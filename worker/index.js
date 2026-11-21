export default {
    async fetch(request, env) {
      const { pathname } = new URL(request.url);
  
      if (pathname === "/api/links" && request.method === "GET") {
        const groups = (await env.DB.prepare("SELECT * FROM groups ORDER BY sort").all()).results;
        const links  = (await env.DB.prepare("SELECT * FROM links ORDER BY sort").all()).results;
        return Response.json(
          groups.map((g) => ({ ...g, links: links.filter((l) => l.group_id === g.id) }))
        );
      }
  
      return Response.json({ error: "not found" }, { status: 404 });
    },
  };