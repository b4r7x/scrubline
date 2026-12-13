// Cloudflare runs this only for a request that matches no file and isn't a navigation; no-store lets a file missing mid-deploy be fetched again.
export default {
  fetch: () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } }),
};
