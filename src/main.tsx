import { render } from "preact";
import "./styles.css";
import { followOthers } from "./app/settings";
import { App } from "./ui/App";
import { paintPaper } from "./ui/paper";

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
if (!import.meta.env.DEV || !(await import("./app/local-play")).openingLibrary(root)) {
  followOthers();
  paintPaper();
  render(<App />, root);
}
