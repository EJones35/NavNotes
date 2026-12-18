export default {
  async fetch(request) {
    return new Response(
      JSON.stringify({
        status: "online",
        message: "Personal Database API is running."
      }),
      {
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
  }
};
