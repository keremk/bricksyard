import type { App } from '../project/connected.ts'
import { icon } from '../interface/icons.ts'

// The AI apps a set can be handed to, each with its own link and one-time setup.
// Cloud sessions can't reach the owner's localhost, even when the editor runs locally.
const address='https://bricksyard.app/mcp'
export const web='target="_blank" rel="noopener noreferrer"'
const copy=(text:string)=>`<span class="copy-field"><code>${text}</code><button type="button" class="icon" data-copy="${text}" aria-label="Copy ${text}" title="Copy">${icon('copy',17)}</button></span>`
export interface AppInfo {
  id:App
  name:string
  // Who answers there
  agent:string
  open:string
  add?:string
  connect:string
}
export const apps:AppInfo[]=[
  {
    // https://code.claude.com/docs/en/web-quickstart#pre-fill-sessions
    id:'claude',name:'Claude Code',agent:'Claude',open:'https://claude.ai/code?prompt=',
    add:'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Bricks%20Yard&connectorUrl='+encodeURIComponent(address),
    connect:'<p>Claude needs Bricks Yard once. Choose <b>Add</b> in the window that opens.</p>'
  },
  {
    id:'chatgpt',name:'ChatGPT',agent:'ChatGPT',open:'https://chatgpt.com/?prompt=',
    connect:`<ol><li>In <a href="https://chatgpt.com/plugins" ${web}>ChatGPT Plugins</a>, press plus and choose <b>Add custom MCP server</b>.</li>
      <li>Enter ${copy(address)}</li>
      <li>Choose <b>Create as a plugin</b>, then install it.</li></ol>`
  },
  {
    id:'claude-code',name:'Claude Code CLI',agent:'Claude',open:'claude-cli://open?q=',
    connect:`<p>Run this once in a terminal.</p>${copy('claude mcp add --transport http --scope user bricks-yard '+address)}`
  },
  {
    id:'codex',name:'Codex',agent:'Codex',open:'codex://new?prompt=',
    connect:`<p>Run this once in a terminal.</p>${copy('codex mcp add bricks-yard --url '+address)}
      <p>Or in <b>Settings</b>, <b>MCP servers</b>, add a <b>Streamable HTTP</b> server.</p>${copy(address)}`
  }
]
export const appOf=(id:App)=>apps.find(a=>a.id===id)!
// Only a website opens in a window of its own. A desktop app handles its link.
export const online=(app:AppInfo)=>app.open.startsWith('https:')
