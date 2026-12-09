const { parseMcqText } = require("./utils/questionParser");

const sample = `
1. What is HTML?
A. Hyper Text Markup Language
B. High Text Machine Language
C. Hyper Tool Markup Language
D. None

2. What is CSS?
A. Computer Style Sheet
B. Cascading Style Sheets
C. Creative Style System
D. None

ANSWER KEY
1-A
`;

const result = parseMcqText(sample);

console.log(JSON.stringify(result, null, 2));