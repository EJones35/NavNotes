function generateToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hashToken(token) {
  const data = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function getCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";

  for (const cookie of cookies.split(";")) {
    const [key, ...value] = cookie.trim().split("=");

    if (key === name) {
      return value.join("=");
    }
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // GET: Health check
    if (url.pathname === "/health" && request.method === "GET") {
      try {
        await env.DB.prepare("SELECT 1").first();
    
        return Response.json({
          status: "online",
          database: "connected"
        });
      } catch (error) {
        return Response.json({
          status: "error",
          database: "disconnected",
          error: error.message
        }, { status: 500 });
      }
    }

    // GET: Retrieve all records
    if (url.pathname === "/records" && request.method === "GET") {
      try {
        const { results } = await env.DB
          .prepare("SELECT * FROM records ORDER BY created_at DESC")
          .all();

        return Response.json(results);
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }

    // GET: Retrieve a specific record
    if (url.pathname.match(/^\/records\/\d+$/) && request.method === "GET") {
      try {
        const id = Number(url.pathname.split("/")[2]);
    
        const record = await env.DB
          .prepare("SELECT * FROM records WHERE id = ?")
          .bind(id)
          .first();
    
        if (!record) {
          return Response.json({ error: "Record not found." }, { status: 404 });
        }
    
        return Response.json(record);
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }

    // POST: Create a record
    if (url.pathname === "/records" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
          return Response.json({ error: "A title is required." }, { status: 400 });
        }

        const result = await env.DB
          .prepare(
            "INSERT INTO records (title, content, category) VALUES (?, ?, ?)"
          )
          .bind(body.title.trim(), body.content ?? "", body.category ?? "")
          .run();

        return Response.json({
          success: true,
          id: result.meta.last_row_id
        }, { status: 201 });
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }

    // PUT: Update a record
    if (url.pathname.match(/^\/records\/\d+$/) && request.method === "PUT") {
      try {
        const id = Number(url.pathname.split("/")[2]);
        const body = await request.json();

        if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
          return Response.json({ error: "A title is required." }, { status: 400 });
        }

        const result = await env.DB
          .prepare(`
            UPDATE records
            SET title = ?, content = ?, category = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `)
          .bind(
            body.title.trim(),
            body.content ?? "",
            body.category ?? "",
            id
          )
          .run();

        if (result.meta.changes === 0) {
          return Response.json({ error: "Record not found." }, { status: 404 });
        }

        return Response.json({ success: true });
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }

    // DELETE: Permanently delete a record
    if (url.pathname.match(/^\/records\/\d+$/) && request.method === "DELETE") {
      try {
        const id = Number(url.pathname.split("/")[2]);

        const result = await env.DB
          .prepare("DELETE FROM records WHERE id = ?")
          .bind(id)
          .run();

        if (result.meta.changes === 0) {
          return Response.json({ error: "Record not found." }, { status: 404 });
        }

        return Response.json({ success: true });
      } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
    }

    return Response.json({ error: "Endpoint not found" }, { status: 404 });
  }
};
