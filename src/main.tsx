import italic from "@fontsource/alegreya/files/alegreya-latin-400-italic.woff2?url";
import regular from "@fontsource/alegreya/files/alegreya-latin-400-normal.woff2?url";
import bold from "@fontsource/alegreya/files/alegreya-latin-700-normal.woff2?url";
import medium from "@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2?url";
import strong from "@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2?url";
import { paintPaper } from "./ui/paper";

// The dev module and the page that shares the save library have different origins.
function loadFont(file: string, family: string, weight: string, style = "normal") {
  const url = new URL(file, import.meta.url);
  const face = new FontFace(family, `url("${url.href}")`, { weight, style });
  document.fonts.add(face);
  return face.load();
}

const root = document.getElementById("app");
if (!root) throw new Error("index.html is missing #app");
if (!import.meta.env.DEV || !(await import("./app/local-play")).openingLibrary(root)) {
  // Prepare the sheet during startup, before yielding to the asynchronous game import.
  const fonts = [
    loadFont(regular, "Alegreya", "400"),
    loadFont(italic, "Alegreya", "400", "italic"),
    loadFont(bold, "Alegreya", "700"),
    loadFont(medium, "Alegreya Sans", "500"),
    loadFont(strong, "Alegreya Sans", "700"),
  ];
  paintPaper();
  const [game] = await Promise.all([import("./launch"), ...fonts]);
  game.launch(root);
}
