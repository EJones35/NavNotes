export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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

    return Response.json(
      { error: "Endpoint not found" },
      { status: 404 }
    );
  }
};
