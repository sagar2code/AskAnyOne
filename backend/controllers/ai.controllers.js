import OpenAI from "openai";
import fetch from "node-fetch";

const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
});

export async function askAI(req, res) {
    try {
        const { question } = req.body;
        const imageUrl = req.file ? req.file.path : null;

        let messages;

        if (imageUrl) {
            // With image
            messages = [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: question
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: imageUrl
                            }
                        }
                    ]
                }
            ];
        } else {
            // Text only
            messages = [
                {
                    role: "user",
                    content: question
                }
            ];
        }

        const response = await client.chat.completions.create({
            model: "openrouter/auto",
            messages: messages
        });

        const answer = response.choices[0].message.content;
        res.json({ answer });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "AI request failed" });
    }
}