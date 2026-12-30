const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
if (!import.meta.env.DEV || !(await import("./app/local-play")).openingLibrary(root)) {
  (await import("./launch")).launch(root);
}
