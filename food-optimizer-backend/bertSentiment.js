import { pipeline } from '@xenova/transformers';

let sentimentModel = null;

export async function loadBERT() {
  if (!sentimentModel) {
    sentimentModel = await pipeline(
      'sentiment-analysis',
      'Xenova/distilbert-base-uncased-finetuned-sst-2-english'
    );
    console.log('✅ Local BERT model loaded');
  }
  return sentimentModel;
}
