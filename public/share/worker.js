// Scoped to /share/ only. No caching, background sync, or Calendar requests.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "POST" || request.mode !== "navigate" ||
      new URL(request.url).pathname !== "/share/") return;
  event.respondWith((async () => {
    const form = await request.formData();
    const fields = new URLSearchParams();
    for (const key of ["title", "text", "url"]) {
      const value = form.get(key);
      if (typeof value === "string") fields.set(key, value.slice(0, 4000));
    }
    // The fragment stays client-side and is removed before the router starts.
    return Response.redirect(new URL("/log#share=" + fields, self.location.origin), 303);
  })());
});
