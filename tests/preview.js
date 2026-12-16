import { preview } from "astro";

export default async function startPreview(config) {
  const { hostname, port } = new URL(config.projects[0].use.baseURL);
  const server = await preview({
    server: { host: hostname, port: Number(port) },
  });

  if (server.port !== Number(port)) {
    await server.stop();
    throw new Error(`The browser test port ${port} is already in use.`);
  }

  return () => server.stop();
}
