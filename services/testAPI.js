import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

console.log('🔍 Listing available models...\n');

// List all available models
const listUrl = `https://generativelanguage.googleapis.com/v1/models?key=${API_KEY}`;

fetch(listUrl)
  .then(res => res.json())
  .then(data => {
    console.log('✅ Available Models:\n');
    
    if (data.models) {
      data.models.forEach(model => {
        console.log(`📦 ${model.name}`);
        console.log(`   Supported: ${model.supportedGenerationMethods?.join(', ')}`);
        console.log('');
      });
    } else {
      console.log('❌ No models found or error:', data);
    }
  })
  .catch(err => {
    console.error('❌ Error:', err.message);
  });