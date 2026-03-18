import dotenv from "dotenv";
const result = dotenv.config();
console.log(result);
console.log(process.env.GEMINI_API_KEY);
