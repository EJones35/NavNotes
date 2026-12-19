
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

async function getAuthenticatedUser(request, env) {
  const token = getCookie(request, "navnotes_session");

  if (!token) {
    return null;
  }

  const tokenHash = await hashToken(token);

  const session = await env.DB
    .prepare(`
      SELECT users.id, users.email, users.name, users.picture
      FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ?
      AND sessions.expires_at > ?
    `)
    .bind(tokenHash, Math.floor(Date.now() / 1000))
    .first();

  return session || null;
}

function base64UrlEncode(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // GET: Check current authentication
    if (url.pathname === "/auth/me" && request.method === "GET") {
      try {
        const user = await getAuthenticatedUser(request, env);
    
        if (!user) {
          return Response.json(
            { authenticated: false },
            { status: 401 }
          );
        }
    
        return Response.json({
          authenticated: true,
          user: user
        });
      } catch (error) {
        return Response.json(
          { error: "Failed to check authentication." },
          { status: 500 }
        );
      }
    }

    // POST: Log out
    if (url.pathname === "/auth/logout" && request.method === "POST") {
      try {
        const token = getCookie(request, "navnotes_session");
    
        if (token) {
          const tokenHash = await hashToken(token);
    
          await env.DB
            .prepare("DELETE FROM sessions WHERE token_hash = ?")
            .bind(tokenHash)
            .run();
        }
    
        return new Response(
          JSON.stringify({ success: true }),
          {
            headers: {
              "Content-Type": "application/json",
              "Set-Cookie": "navnotes_session=; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Path=/"
            }
          }
        );
      } catch (error) {
        return Response.json(
          { error: "Failed to log out." },
          { status: 500 }
        );
      }
    }

    // GET: Start Google authentication
    if (url.pathname === "/auth/google" && request.method === "GET") {
      const state = generateToken();

      const verifierBytes = new Uint8Array(32);
      crypto.getRandomValues(verifierBytes);

      const verifier = base64UrlEncode(verifierBytes);

      const challengeBytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(verifier)
      );

      const challenge = base64UrlEncode(challengeBytes);

      const redirectUri =
        "https://nav-notes.scratchdb.workers.dev/auth/google/callback";

      const googleUrl = new URL(
        "https://accounts.google.com/o/oauth2/v2/auth"
      );

      googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
      googleUrl.searchParams.set("redirect_uri", redirectUri);
      googleUrl.searchParams.set("response_type", "code");
      googleUrl.searchParams.set("scope", "openid email profile");
      googleUrl.searchParams.set("state", state);
      googleUrl.searchParams.set("code_challenge", challenge);
      googleUrl.searchParams.set("code_challenge_method", "S256");

      const headers = new Headers({
        Location: googleUrl.toString()
      });

      headers.append(
        "Set-Cookie",
        `oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Max-Age=600; Path=/auth/google/callback`
      );

      headers.append(
        "Set-Cookie",
        `oauth_verifier=${verifier}; HttpOnly; Secure; SameSite=Lax; Max-Age=600; Path=/auth/google/callback`
      );

      return new Response(null, {
        status: 302,
        headers
      });
    }

    // GET: Handle Google's authentication callback
    if (
      url.pathname === "/auth/google/callback" &&
      request.method === "GET"
    ) {
      const state = url.searchParams.get("state");
      const code = url.searchParams.get("code");

      const savedState = getCookie(request, "oauth_state");
      const verifier = getCookie(request, "oauth_verifier");

      const headers = new Headers();

      headers.append(
        "Set-Cookie",
        "oauth_state=; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Path=/auth/google/callback"
      );

      headers.append(
        "Set-Cookie",
        "oauth_verifier=; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Path=/auth/google/callback"
      );

      if (!state || !code || state !== savedState || !verifier) {
        return new Response("Invalid authentication request.", {
          status: 400,
          headers
        });
      }

      try {
        const redirectUri =
          "https://nav-notes.scratchdb.workers.dev/auth/google/callback";

        const tokenResponse = await fetch(
          "https://oauth2.googleapis.com/token",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
              code,
              client_id: env.GOOGLE_CLIENT_ID,
              client_secret: env.GOOGLE_CLIENT_SECRET,
              redirect_uri: redirectUri,
              grant_type: "authorization_code",
              code_verifier: verifier
            })
          }
        );

        if (!tokenResponse.ok) {
          throw new Error("Google token exchange failed.");
        }

        const tokens = await tokenResponse.json();

        const userResponse = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          {
            headers: {
              Authorization: `Bearer ${tokens.access_token}`
            }
          }
        );

        if (!userResponse.ok) {
          throw new Error("Failed to retrieve Google account.");
        }

        const googleUser = await userResponse.json();

        if (
          !googleUser.sub ||
          !googleUser.email ||
          googleUser.email_verified !== true
        ) {
          throw new Error("Google account details could not be verified.");
        }

        await env.DB.prepare(`
          INSERT INTO users (google_sub, email, name, picture)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(google_sub) DO UPDATE SET
            email = excluded.email,
            name = excluded.name,
            picture = excluded.picture
        `)
          .bind(
            googleUser.sub,
            googleUser.email,
            googleUser.name ?? null,
            googleUser.picture ?? null
          )
          .run();

        const user = await env.DB.prepare(
          "SELECT id FROM users WHERE google_sub = ?"
        )
          .bind(googleUser.sub)
          .first();

        const sessionToken = generateToken();
        const tokenHash = await hashToken(sessionToken);

        const expiresAt =
          Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60);

        await env.DB.prepare(`
          INSERT INTO sessions (token_hash, user_id, expires_at)
          VALUES (?, ?, ?)
        `)
          .bind(tokenHash, user.id, expiresAt)
          .run();

        headers.set("Location", "/");

        headers.append(
          "Set-Cookie",
          `navnotes_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000; Path=/`
        );

        return new Response(null, {
          status: 302,
          headers
        });

      } catch (error) {
        console.error("Google authentication failed:", error);

        return new Response("Google authentication failed.", {
          status: 500,
          headers
        });
      }
    }

    // GET: Retrieve all users (Admin only)
    if (url.pathname === "/admin/users" && request.method === "GET") {
        const user = await getAuthenticatedUser(request, env);
    
        if (!user || user.email.toLowerCase() !== env.ADMIN_EMAIL.toLowerCase()) {
            return Response.json(
                { error: "Access denied." },
                { status: 403 }
            );
        }
    
        try {
            const { results } = await env.DB
                .prepare(`
                    SELECT id, name, email, picture, created_at
                    FROM users
                    ORDER BY created_at DESC
                `)
                .all();
    
            return Response.json(results);
        } catch (error) {
            return Response.json(
                { error: "Failed to retrieve users." },
                { status: 500 }
            );
        }
    }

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
    
    // Require authentication for all record endpoints
    let authenticatedUser = null;
    
    if (url.pathname.startsWith("/records")) {
      authenticatedUser = await getAuthenticatedUser(request, env);
    
      if (!authenticatedUser) {
        return Response.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }
    }
    
    // GET: Retrieve all records
    if (url.pathname === "/records" && request.method === "GET") {
      try {
        const { results } = await env.DB
          .prepare(`
            SELECT * FROM records
            WHERE user_id = ?
            ORDER BY created_at DESC
                   `)
          .bind(authenticatedUser.id)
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
          .prepare("SELECT * FROM records WHERE id = ? AND user_id = ?")
          .bind(id, authenticatedUser.id)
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
            "INSERT INTO records (user_id, title, content, category) VALUES (?, ?, ?, ?)"
          )
          .bind(authenticatedUser.id, body.title.trim(), body.content ?? "", body.category ?? "")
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
            WHERE id = ? AND user_id = ?
          `)
          .bind(
            body.title.trim(),
            body.content ?? "",
            body.category ?? "",
            id,
            authenticatedUser.id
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
          .prepare("DELETE FROM records WHERE id = ? AND user_id = ?")
          .bind(id, authenticatedUser.id)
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
