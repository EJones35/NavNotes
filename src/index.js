export default {
  async fetch(request, env) {
    try {
      const result = await env.DB.prepare(
        "SELECT 1 AS test"
      ).first();

      return Response.json({
        status: "online",
        database: "connected",
        test: result.test
      });

    } catch (error) {
      return Response.json({
        status: "error",
        message: error.message
      }, { status: 500 });
    }
  }
};
