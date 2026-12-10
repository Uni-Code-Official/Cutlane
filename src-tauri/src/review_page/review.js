const select = (id) => document.getElementById(id);
const movie = select("movie"), notes = select("notes"), form = select("new-note"), status = select("status");
let role = "viewer";

function timecode(value) {
  const seconds = Math.max(0, Math.floor(value));
  const fraction = Math.floor((value - seconds) * 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}.${String(fraction).padStart(3, "0")}`;
}

async function request(path, body) {
  const options = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function refresh() {
  try {
    const result = await request("notes");
    role = result.role;
    select("title").textContent = result.title;
    select("role").textContent = { editor: "Editor link", reviewer: "Reviewer link", viewer: "Viewer link" }[role];
    form.hidden = role === "viewer";
    notes.replaceChildren(...result.notes.map((note) => {
      const item = document.createElement("li"), top = document.createElement("div");
      const at = document.createElement("button");
      at.type = "button";
      at.textContent = timecode(note.at);
      at.addEventListener("click", () => { movie.currentTime = note.at; });
      const author = document.createElement("strong");
      author.textContent = note.author;
      const text = document.createElement("p");
      text.textContent = note.text;
      top.append(at, author);
      if (note.resolved) {
        const solved = document.createElement("small");
        solved.textContent = "Resolved";
        top.append(solved);
      }
      if (role === "editor") {
        const resolve = document.createElement("button");
        resolve.type = "button";
        resolve.textContent = note.resolved ? "Reopen" : "Resolve";
        resolve.addEventListener("click", async () => {
          try { await request("resolve", { id: note.id, resolved: !note.resolved }); await refresh(); }
          catch (error) { status.textContent = error.message; }
        });
        top.append(resolve);
      }
      item.append(top, text);
      return item;
    }));
    status.textContent = result.notes.length ? "" : "No comments yet.";
  } catch (error) { status.textContent = error.message; }
}

movie.addEventListener("timeupdate", () => { select("clock").textContent = timecode(movie.currentTime); });
select("refresh").addEventListener("click", refresh);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (role === "viewer") return;
  try {
    await request("notes", { at: movie.currentTime, author: select("author").value, text: select("comment").value });
    select("comment").value = "";
    await refresh();
  } catch (error) { status.textContent = error.message; }
});
void refresh();
