import { render } from "preact";

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
render(<h1>Sea Farer</h1>, root);
