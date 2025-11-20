// geminiService.js - FIXED DUPLICATE ISSUE

export const getPriceSuggestion = async (productName, quantity, county, description) => {
  const API_KEY = process.env.GEMINI_API_KEY;
  
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  console.log('🔍 Starting AI price suggestion...');
  console.log('Product:', productName);
  console.log('Quantity:', quantity);
  console.log('County:', county);
  console.log('Description:', description);

  const prompt = `You are a Kenyan agricultural market analyst. Analyze this product and provide a realistic wholesale price range in Kenyan Shillings (KES).

Product Details:
- Product Name: ${productName}
- Quantity: ${quantity}
- County/Region: ${county}
${description ? `- Description: ${description}` : ''}

Consider:
1. Current market conditions in ${county}
2. Typical wholesale prices in Kenya
3. Seasonal factors
4. Transportation costs from ${county} to major markets
5. Quality and supply levels

Provide a realistic price range per unit (kg, crate, etc.) that farmers can expect from wholesalers/retailers.

Respond with ONLY valid JSON in this exact format (no markdown, no extra text):
{"min": <number>, "max": <number>, "explanation": "<brief 1-2 sentence market analysis>"}

Example: {"min": 80, "max": 120, "explanation": "Coffee from Meru typically sells at KES 80-120 per kg wholesale based on current season supply"}`;

  const modelsToTry = [
    'models/gemini-2.5-flash',
    'models/gemini-2.0-flash',
    'models/gemini-flash-latest',
    'models/gemini-2.5-pro',
    'models/gemini-pro-latest'
  ];

  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`📤 Trying model: ${modelName}...`);
      
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${API_KEY}`;

      const requestBody = {
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 200
        }
      };
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        lastError = data.error?.message || 'API error';
        console.log(`❌ ${modelName} failed: ${lastError}`);
        continue;
      }
      
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!text) {
        lastError = 'No text in response';
        console.log(`❌ ${modelName} returned no text`);
        continue;
      }
      
      console.log(`✅ ${modelName} works!`);
      console.log('📄 AI Response:', text);
      
      const cleanText = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanText);
      
      if (!parsed.min || !parsed.max || !parsed.explanation) {
        lastError = 'Invalid JSON structure';
        console.log(`❌ ${modelName} returned invalid structure`);
        continue;
      }
      
      console.log('✅ Parsed successfully:', parsed);
      return parsed;
      
    } catch (modelError) {
      lastError = modelError.message;
      console.log(`❌ ${modelName} error: ${modelError.message}`);
      continue;
    }
  }
  
  throw new Error(`All models failed. Last error: ${lastError}`);
};

export const calculateLoanOffer = async (transactionVolume, reserveValue, userEmail) => {
  const API_KEY = process.env.GEMINI_API_KEY;
  
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  console.log('💰 Starting AI loan calculation...');
  console.log('Transaction Volume: KES', transactionVolume);
  console.log('Reserve Value: KES', reserveValue);

  const prompt = `You are a financial analyst for an agricultural lending platform in Kenya.

Analyze this farmer's profile and provide a loan offer:
- 6-Month Transaction Volume: KES ${transactionVolume}
- Verified Crop Reserve Value: KES ${reserveValue}
- User: ${userEmail}

Based on this data, calculate:
1. Maximum loan amount (should be 20-40% of transaction volume or 40-60% of reserve value, whichever is lower)
2. Monthly interest rate (competitive rates in Kenya are 2-4% per month for agricultural loans)
3. Brief explanation of the offer

IMPORTANT: Respond ONLY with valid JSON in this exact format (no markdown):
{
  "maxLoanAmount": <number>,
  "interestRate": <number>,
  "explanation": "<string explaining the offer>"
}

Consider:
- Low transaction volume = lower loan, slightly higher interest
- High reserve value = higher loan, lower interest  
- Encourage growth while managing risk
- Be realistic about Kenyan agricultural lending standards`;

  const modelsToTry = [
    'models/gemini-2.5-flash',
    'models/gemini-2.0-flash',
    'models/gemini-flash-latest',
    'models/gemini-2.5-pro',
    'models/gemini-pro-latest'
  ];

  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`📤 Trying model: ${modelName} for loan calculation...`);
      
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${API_KEY}`;

      const requestBody = {
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 300
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        lastError = data.error?.message || 'API error';
        console.log(`❌ ${modelName} failed: ${lastError}`);
        continue;
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      
      if (!text) {
        lastError = 'No text in response';
        console.log(`❌ ${modelName} returned no text`);
        continue;
      }

      console.log(`✅ ${modelName} works for loan calculation!`);
      console.log('📄 AI Response:', text);

      const cleanedText = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const loanOffer = JSON.parse(cleanedText);

      if (!loanOffer.maxLoanAmount || !loanOffer.interestRate || !loanOffer.explanation) {
        lastError = 'Invalid JSON structure';
        console.log(`❌ ${modelName} returned invalid structure`);
        continue;
      }

      console.log('✅ Loan offer parsed successfully:', loanOffer);
      return loanOffer;
      
    } catch (modelError) {
      lastError = modelError.message;
      console.log(`❌ ${modelName} error: ${modelError.message}`);
      continue;
    }
  }
  
  throw new Error(`All models failed. Last error: ${lastError}`);
};