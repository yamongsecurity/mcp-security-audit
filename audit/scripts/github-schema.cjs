// The archived GitHub server calls the Zod 3 converter with Zod 4 inputs.
// Only its own import uses this adapter. The SDK keeps its original converter.
const { toJSONSchema } = require('zod')

exports.zodToJsonSchema = (schema) => toJSONSchema(schema, { io: 'input', target: 'draft-7' })
