// Optional local companion for clients with stdio MCP support.
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { connector } from './tools.mjs'
const server=connector()
await server.connect(new StdioServerTransport())
