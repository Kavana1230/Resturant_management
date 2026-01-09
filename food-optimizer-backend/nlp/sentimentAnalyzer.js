// food-optimizer-backend/nlp/sentimentAnalyzer.js
const natural = require('natural');
const tokenizer = new natural.WordTokenizer();

// Simple sentiment analysis function
function analyzeSentiment(text) {
    text = text.toLowerCase();
    
    // English sentiment words
    const positiveWords = [
        'good', 'great', 'excellent', 'awesome', 'amazing', 'delicious', 'tasty',
        'yummy', 'perfect', 'wonderful', 'best', 'love', 'enjoyed', 'satisfied',
        'fantastic', 'outstanding', 'superb', 'brilliant', 'flawless', 'perfect'
    ];
    
    const negativeWords = [
        'bad', 'worst', 'terrible', 'awful', 'disgusting', 'poor', 'horrible',
        'disappointing', 'unpleasant', 'tasteless', 'bland', 'overcooked',
        'undercooked', 'expensive', 'slow', 'rude', 'dirty', 'cold', 'salty',
        'spicy', 'sour'
    ];
    
    // Hindi sentiment words
    const hindiPositive = ['अच्छा', 'बढ़िया', 'शानदार', 'उत्कृष्ट', 'स्वादिष्ट', 'मजेदार'];
    const hindiNegative = ['बुरा', 'खराब', 'बेकार', 'घटिया', 'बेस्वाद', 'महंगा'];
    
    // Kannada sentiment words
    const kannadaPositive = ['ಒಳ್ಳೆಯದು', 'ಅದ್ಭುತ', 'ಉತ್ತಮ', 'ರುಚಿಕರ', 'ಒಳ್ಳೆಯ', 'ಅತ್ಯುತ್ತಮ'];
    const kannadaNegative = ['ಕೆಟ್ಟದು', 'ಹಾಳು', 'ಚೆನ್ನಾಗಿಲ್ಲ', 'ರುಚಿಯಿಲ್ಲ', 'ದುಬಾರಿ', 'ಕೆಟ್ಟ'];
    
    // Combine all languages
    const allPositive = [...positiveWords, ...hindiPositive, ...kannadaPositive];
    const allNegative = [...negativeWords, ...hindiNegative, ...kannadaNegative];
    
    const tokens = tokenizer.tokenize(text);
    let positiveScore = 0;
    let negativeScore = 0;
    
    tokens.forEach(token => {
        if (allPositive.includes(token)) {
            positiveScore++;
        }
        if (allNegative.includes(token)) {
            negativeScore++;
        }
    });
    
    // Calculate sentiment
    if (positiveScore > negativeScore) {
        return 'positive';
    } else if (negativeScore > positiveScore) {
        return 'negative';
    } else {
        return 'neutral';
    }
}

module.exports = { analyzeSentiment };