import { render } from "preact";
import "./styles.css";
import { followOthers } from "./app/settings";
import { App } from "./ui/App";

export function launch(root: HTMLElement) {
  followOthers();
  render(<App />, root);
}
