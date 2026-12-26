import { render } from "preact";
import "./styles.css";
import { App } from "./ui/App";

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
render(<App />, root);
