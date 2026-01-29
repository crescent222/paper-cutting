
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function generateTemplateIdea(subject: string) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Suggest a traditional Chinese paper-cutting (Jianzhi) motif for the theme: "${subject}". 
      CRITICAL RULE: In Jianzhi, all colored parts must be CONNECTED. Nothing can float.
      Explain its symbolic meaning and provide 3 design tips to ensure the pattern stays in one piece when cut. 
      Format the response as JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            meaning: { type: Type.STRING },
            elements: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["title", "meaning", "elements"]
        }
      }
    });
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini Error:", error);
    return null;
  }
}

export async function analyzeImageForPattern(base64Image: string) {
  try {
    // Fix: Use correct multimodal content structure with { parts: [...] }
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image
            }
          },
          {
            text: "Identify the main subject and describe how to simplify it into a traditional Chinese paper cut. Ensure all parts remain connected (千刻不离，万剪不断). Suggest where to add bridge connections."
          }
        ]
      }
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Failed to analyze image.";
  }
}
