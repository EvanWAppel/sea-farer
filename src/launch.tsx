import { render } from "preact";
import "./styles.css";
import { followOthers } from "./app/settings";
import { App } from "./ui/App";
import { paintPaper } from "./ui/paper";

export function launch(root: HTMLElement) {
  followOthers();
  paintPaper();
  render(<App />, root);
}
