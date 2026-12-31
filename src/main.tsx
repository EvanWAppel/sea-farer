import { paintPaper } from "./ui/paper";

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
if (!import.meta.env.DEV || !(await import("./app/local-play")).openingLibrary(root)) {
  // Prepare the sheet during startup, before yielding to the asynchronous game import.
  paintPaper();
  (await import("./launch")).launch(root);
}
