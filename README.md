# andrewjames11.co.uk

The source of [www.andrewjames11.co.uk](https://www.andrewjames11.co.uk), served by GitHub Pages from `main`. There is no build step: what is here is what is online.

| Path                                        | What it is                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `index.html`                                | The home page                                                               |
| `corpse-control/`                           | [Corpse Control](https://www.andrewjames11.co.uk/corpse-control/), a zombie defence game |
| `corpse-control/nightshift.html`            | Night Shift, an idle game set in the same world                             |
| `deadshift/`                                | Sends old links to Corpse Control                                           |
| `js-index.html` and the pages it links to   | JavaScript Playground, a 2024 course project. [Read about it](docs/javascript-project.md) |
| `project-1-files/`                          | An HTML and CSS course project                                              |
| `css/`, `js/`, `fonts/`, `images/`          | Shared by the pages above                                                   |
| `docs/`                                     | Project write-ups and wireframes. Not linked from the site                  |

## Corpse Control is built elsewhere

`corpse-control/game.js`, `game.css` and `index.html` are **built files**. They are made from about 90 source files in a private repository, tested, minified and copied here by a release script. Do not edit them here: the next release replaces them.

Night Shift is separate. `nightshift.html` and `nightshift-002.js` have their own releases, and a Corpse Control release never touches them.

## Working on the site

Open the folder with any static server, for example:

```bash
npx serve .
```

Pushing to `main` puts the change online within a few minutes.
