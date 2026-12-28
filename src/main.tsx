import { render } from "preact";
import "./styles.css";
import { followOthers } from "./app/settings";
import { App } from "./ui/App";

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
followOthers();
render(<App />, root);
