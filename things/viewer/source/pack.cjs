const fs = require("fs");
const read = path => fs.readFileSync(path, "utf8");
const cfg = require("./configs.json");
const licence = read(require.resolve("three").replace(/build\/three.cjs$/, "LICENSE"));
const ids = Object.keys(cfg);
const assets = ids.map(id => {
  const [title, detail, ,targetY,height,width,azimuth,elevation] = cfg[id];
  const model = id+".glb", poster = "posters/"+id+".webp";
  const bytes = fs.statSync("../"+model).size;
  fs.accessSync("../"+poster);
  return {id,title,detail,model,poster,bytes,camera:{targetY,height,width,azimuth,elevation}};
});
fs.writeFileSync("../manifest.json",JSON.stringify(assets,null,2)+"\n");
function thumb(id) {
  const image = fs.readFileSync(id+"-thumb.png").toString("base64");
  const name = cfg[id][0].replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
  return `<a href="#${id}" data-id="${id}" title="${name}" aria-label="${name}"><img src="data:image/png;base64,${image}" alt=""></a>`;
}
const layout = read("gallery.html").replace("THUMBS",()=>ids.map(thumb).join(""));
const page = read("template.html")
  .replace("BINARY",()=>JSON.stringify(Object.fromEntries(ids.map(id=>[id,null]))))
  .replace("<canvas",()=>layout+"<canvas")
  .replace("<script>PLAYER",()=>'<script id="config" type="application/json">'+JSON.stringify(cfg).replaceAll("<","\\u003c")+'</script><script>/* '+licence+' */\n'+read("bundle.js"));
fs.writeFileSync("../index.html",page);
