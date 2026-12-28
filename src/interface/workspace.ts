import { asset } from '../assets.ts'
import { button, modal, search } from './controls.ts'
import { icon } from './icons.ts'

export const workspace=`
  <header id="bar">
    <button class="brand" data-action="landing" aria-label="Bricks Yard home"><img src="${asset('mark.svg')}" alt=""><span>Bricks Yard</span></button>
    <div class="rule"></div>
    <button id="title" type="button" data-action="files" aria-label="Project menu" aria-expanded="false"><span id="name"></span>${icon('down',17)}</button>
    <span id="status" role="status"></span>
    <div class="spacer"></div>
    <button id="quick-sets" type="button" class="soft" data-action="sets" aria-label="My sets">${icon('folder',17)}<span>My sets</span></button>
    <button id="quick-new" type="button" class="soft" data-action="start" aria-label="New set">${icon('add',17)}<span>New set</span></button>
    <button id="modify" type="button" data-action="modify" class="soft" aria-label="Modify with AI">${icon('idea',18)}<span>Modify with AI</span></button>
    <button id="mode" type="button" data-action="mode" class="outline" aria-label="Explore set">${icon('orbit',18)}<span>Explore</span></button>
    <div class="edits">
      ${button('undo','Undo (⌘Z)','undo')}${button('redo','Redo (⇧⌘Z)','redo')}
    </div>
    <div class="rule split"></div>
    <button type="button" class="guide-button soft" data-action="guide" aria-label="Instructions">${icon('book',19)}<span>Instructions</span></button>
    <button type="button" class="primary" data-action="order" aria-label="Parts list">${icon('list',19)}<span>Parts list</span></button>
  </header>
  <div id="bench">
    <aside id="drawer" aria-label="Parts library">
      <div class="drawer-header">
        <div class="heading"><h1>Parts library</h1>${button('drawer','Hide parts library','panels','muted',19)}</div>
        ${search('search','Search parts or ID')}
        <div class="filters">
          <button type="button" data-action="category" aria-label="Filter by category"><span id="category">All categories</span>${icon('down',15)}</button>
          <button type="button" data-action="filter" aria-label="Filter by color"><span id="filter"></span>${icon('down',15)}</button>
        </div>
      </div>
      <div id="catalog"></div>
      <div class="drawer-footer">${button('help','Help & shortcuts','help','',19)}
        <button data-action="help" class="small">Help & shortcuts</button><span class="spacer"></span><kbd>?</kbd>
      </div>
    </aside>
    <div id="guide" hidden></div>
    <section id="stage" aria-label="3D builder">
      <canvas id="workbench" tabindex="0" aria-label="Build table. Drag to orbit and scroll to zoom."></canvas>
      <div id="loading"><img src="${asset('mark.svg')}" alt=""><span>Preparing the workbench…</span></div>
      <div class="corner top-left">
        <div class="surface" id="tour" hidden></div>
        <button type="button" class="surface" id="reopen" data-action="drawer" aria-label="Show parts library">${icon('show',19)} Parts</button>
      </div>
      <div class="surface toolbar" id="tools" role="toolbar" aria-label="Editing tools">
        ${button('select','Select (V)','select')}
        ${button('pan','Pan (H)','pan')}
        <div class="rule"></div>
        ${button('paint','Paint (B)','paint')}
        ${button('pick','Pick part (I)','pick')}
        ${button('erase','Erase (E)','eraser')}
        <div class="rule"></div>
        ${button('grid','Toggle grid (G)','grid')}
        ${button('layers','View layers (X)','layers')}
      </div>
      <div class="surface" id="slice" hidden>
        <div class="slice-info"><strong id="level"></strong><small id="hidden-count"></small>
          ${button('layers','Show all layers','close','muted',16)}</div>
        <div class="slice-tools">${button('layer-down','Lower layer ([)','minus','',16)}
          <input id="layer" aria-label="Highest visible base layer" type="range" min="0">
          ${button('layer-up','Higher layer (])','add','',16)}</div>
      </div>
      <div class="corner top-right">
        <div id="cube" aria-label="Camera orientation"></div>
        <div class="surface quick">
          ${button('home','Reset view (F)','home','',18)}
          ${button('light','Lighting (L)','sun','',19)}
          ${button('views','Camera views','orbit','',20)}
        </div>
      </div>
      <div class="corner bottom-left">
        <button id="meter" class="surface" type="button" data-action="settings" aria-label="Set details and piece target"></button>
      </div>
      <div class="corner bottom-right">
        <div class="surface zoom">
          ${button('out','Zoom out (−)','minus','',18)}
          <button id="zoom" type="button" data-action="fit" data-tip="Fit to view" aria-label="Fit to view">100%</button>
          ${button('in','Zoom in (+)','add','',18)}
          <div class="rule"></div>
          ${button('full','Focus mode (Shift F)','full','',17)}
        </div>
      </div>
      <button id="bridge" class="surface" type="button" data-action="bridge" hidden></button>
      <div id="editor" class="surface" hidden></div>
      <div id="steps" class="surface" hidden></div>
      <div id="demonstrate" class="surface" hidden></div>
      <div id="placement" hidden></div>
      <div id="toast" role="status" hidden></div>
    </section>
  </div>
  <div id="popup" class="surface menu" hidden></div>
  <div id="tip" role="tooltip" hidden></div>
  <input type="file" id="file" hidden accept="application/json,.json">
  ${modal}
`
