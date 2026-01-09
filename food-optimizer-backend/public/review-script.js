document.addEventListener('DOMContentLoaded', function() {
    // Language selection
    const langButtons = document.querySelectorAll('.lang-btn');
    const reviewText = document.getElementById('reviewText');
    
    langButtons.forEach(button => {
        button.addEventListener('click', function() {
            langButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            // Update placeholder based on language
            const lang = this.dataset.lang;
            updatePlaceholder(lang);
        });
    });
    
    // Star rating
    const stars = document.querySelectorAll('.stars i');
    let selectedRating = 0;
    
    stars.forEach(star => {
        star.addEventListener('click', function() {
            const rating = parseInt(this.dataset.rating);
            selectedRating = rating;
            
            stars.forEach((s, index) => {
                if (index < rating) {
                    s.classList.remove('far');
                    s.classList.add('fas');
                } else {
                    s.classList.remove('fas');
                    s.classList.add('far');
                }
            });
        });
    });
    
    // Submit review
    document.getElementById('submitBtn').addEventListener('click', submitReview);
    
    function updatePlaceholder(lang) {
        const placeholders = {
            'en': 'Share your thoughts about the food, service, and overall experience...',
            'hi': 'भोजन, सेवा और समग्र अनुभव के बारे में अपने विचार साझा करें...',
            'kn': 'ಆಹಾರ, ಸೇವೆ ಮತ್ತು ಒಟ್ಟಾರೆ ಅನುಭವದ ಬಗ್ಗೆ ನಿಮ್ಮ ಆಲೋಚನೆಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ...'
        };
        reviewText.placeholder = placeholders[lang] || placeholders['en'];
    }
    
    async function submitReview() {
        const activeLang = document.querySelector('.lang-btn.active').dataset.lang;
        const review = reviewText.value.trim();
        
        if (!review) {
            showMessage('Please write a review before submitting!', 'error');
            return;
        }
        
        if (selectedRating === 0) {
            showMessage('Please select a rating!', 'error');
            return;
        }
        
        const reviewData = {
            text: review,
            language: activeLang,
            rating: selectedRating,
            timestamp: new Date().toISOString()
        };
        
        try {
            const response = await fetch('/api/reviews', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(reviewData)
            });
            
            if (response.ok) {
                showMessage('Thank you for your feedback! Your review has been submitted.', 'success');
                reviewText.value = '';
                
                // Reset stars
                stars.forEach(star => {
                    star.classList.remove('fas');
                    star.classList.add('far');
                });
                selectedRating = 0;
            } else {
                throw new Error('Failed to submit review');
            }
        } catch (error) {
            console.error('Error:', error);
            showMessage('Oops! Something went wrong. Please try again.', 'error');
        }
    }
    
    function showMessage(text, type) {
        const messageDiv = document.getElementById('message');
        messageDiv.textContent = text;
        messageDiv.className = `message ${type}`;
        
        setTimeout(() => {
            messageDiv.style.display = 'none';
        }, 5000);
    }
});