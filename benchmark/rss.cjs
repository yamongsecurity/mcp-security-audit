// Only the resource benchmark opens this extra pipe. Keep scanner reports intact.
const fs = require('node:fs')
process.on('exit', () => fs.writeSync(3, String(process.resourceUsage().maxRSS)))
