export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // GET: Retrieve all records
    if (url.pathname === "/records" && request.method === "GET") {
      try {
        const { results } = await env.DB
          .prepare("SELECT * FROM records ORDER BY created_at DESC")
          .all();

        return Response.json(results);
      } catch (error) {
        return Response.json(
          { error: error.message },
          { status: 500 }
        );
      }
    }

    // POST: Create a record
    if (url.pathname === "/records" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!body.title || typeof body.title !== "string") {
          return Response.json(
            { error: "A title is required." },
            { status: 400 }
          );
        }

        const result = await env.DB
          .prepare(
            "INSERT INTO records (title, content, category) VALUES (?, ?, ?)"
          )
          .bind(
            body.title,
            body.content ?? "",
            body.category ?? ""
          )
          .run();

        return Response.json({
          success: true,
          id: result.meta.last_row_id
        }, { status: 201 });

      } catch (error) {
        return Response.json(
          { error: error.message },
          { status: 500 }
        );
      }
    }

    return Response.json(
      { error: "Endpoint not found" },
      { status: 404 }
    );
  }
};
