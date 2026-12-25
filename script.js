/* ==================================================
   AUTOMATIC PROJECT LIST

   Asks GitHub for your public repositories and shows
   every one that has a release, newest release first.

   If GitHub can't be reached, the projects written in
   index.html stay on the page instead.
   ================================================== */


/* ---------- Settings ---------- */

const USERNAME = "jacksonhcnz";

// Repositories to leave off the page, for example: ["blog", "crossword"]
const HIDDEN_REPOSITORIES = [];

// How long a visitor's browser remembers the list before asking GitHub again
const MINUTES_TO_REMEMBER = 60;

const STORAGE_NAME = "project-list";


/* ---------- Getting the projects from GitHub ---------- */

// Returns GitHub's answer, or null if the thing asked for doesn't exist
async function askGitHub(path) {
  const response = await fetch("https://api.github.com" + path);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("GitHub answered with error " + response.status);
  }

  return response.json();
}


// Returns one project, or null if the repository has no release
async function getProject(repository) {
  const release = await askGitHub(`/repos/${USERNAME}/${repository.name}/releases/latest`);

  if (release === null) {
    return null;
  }

  return {
    name: repository.name,
    description: repository.description || "",
    codeLink: repository.html_url,
    releaseLink: repository.html_url + "/releases/latest",
    releaseDate: release.published_at
  };
}


async function getProjects() {
  const repositories = await askGitHub(`/users/${USERNAME}/repos?per_page=100`);

  if (repositories === null) {
    throw new Error("GitHub user not found: " + USERNAME);
  }

  const visible = repositories.filter(repository => !HIDDEN_REPOSITORIES.includes(repository.name));
  const results = await Promise.all(visible.map(getProject));
  const projects = results.filter(project => project !== null);

  // Newest release first
  projects.sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));

  return projects;
}


/* ---------- Remembering the list ---------- */

// Returns the remembered list, or null if there isn't a recent one
function loadRememberedProjects() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_NAME));
    const ageInMinutes = (Date.now() - saved.time) / 60000;

    return ageInMinutes < MINUTES_TO_REMEMBER ? saved.projects : null;
  } catch {
    return null;
  }
}


function rememberProjects(projects) {
  try {
    localStorage.setItem(STORAGE_NAME, JSON.stringify({ time: Date.now(), projects: projects }));
  } catch {
    // Some browsers block storage. The page still works without it.
  }
}


/* ---------- Showing the projects ---------- */

// Fills in a copy of the <template> from index.html
function createProjectElement(project) {
  const template = document.querySelector("#project-template");
  const element = template.content.cloneNode(true);

  element.querySelector("h2").textContent = project.name;
  element.querySelector("p").textContent = project.description;
  element.querySelector(".release-button").href = project.releaseLink;
  element.querySelector(".code-link").href = project.codeLink;

  // Tells screen readers which project each link belongs to
  for (const label of element.querySelectorAll(".project-name")) {
    label.textContent = project.name;
  }

  return element;
}


function showProjects(projects) {
  const list = document.querySelector("#project-list");

  list.replaceChildren(...projects.map(createProjectElement));
}


/* ---------- Start ---------- */

async function start() {
  try {
    let projects = loadRememberedProjects();

    if (projects === null) {
      projects = await getProjects();
      rememberProjects(projects);
    }

    if (projects.length > 0) {
      showProjects(projects);
    }
  } catch (error) {
    console.warn("Showing the projects from index.html instead.", error);
  }
}

start();
