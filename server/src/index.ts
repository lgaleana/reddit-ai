import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { searchRedditPostsWorkflow } from './reddit-search-workflow.js';
import { searchSubreddits } from './reddit-client.js';
import { VALID_MODELS } from './openai-client.js';

const app = express();
const PORT = parseInt(process.env.PORT || '3001');


app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Reddit search workflow endpoint with AI scoring
app.post('/api/reddit/search', async (req, res) => {
  try {
    const { subreddit, searchQuery, openaiKey, model, maxPosts } = req.body;

    // Validate input
    if (!subreddit) {
      return res.status(400).json({ 
        error: 'Subreddit is required',
        message: 'Please provide a subreddit name in the request body'
      });
    }

    if (!searchQuery) {
      return res.status(400).json({ 
        error: 'Search query is required',
        message: 'Please provide a search query in the request body'
      });
    }

    if (!openaiKey) {
      return res.status(400).json({ 
        error: 'OpenAI API key is required',
        message: 'Please provide an OpenAI API key in the request body'
      });
    }

    if (!model) {
      return res.status(400).json({ 
        error: 'Model is required',
        message: 'Please provide a model in the request body'
      });
    }

    if (!VALID_MODELS.includes(model)) {
      return res.status(400).json({ 
        error: 'Invalid model',
        message: `Model must be one of: ${VALID_MODELS.join(', ')}`
      });
    }

    if (maxPosts && (typeof maxPosts !== 'number' || maxPosts < 1 || maxPosts > 100)) {
      return res.status(400).json({ 
        error: 'Invalid maxPosts parameter',
        message: 'maxPosts must be a number between 1 and 100'
      });
    }

    console.log(`🎯 Starting Reddit search workflow for subreddit: ${subreddit}`);
    console.log(`🔍 Search query: "${searchQuery}"`);
    console.log(`🤖 Using model: ${model}`);
    if (maxPosts) {
      console.log(`🔢 Max posts requested: ${maxPosts}`);
    }
    
    // Execute the search workflow with scoring
    const result = await searchRedditPostsWorkflow(subreddit, searchQuery, openaiKey, model, maxPosts);
    
    console.log(`✅ Reddit search workflow completed successfully for r/${subreddit}`);
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('❌ Reddit search workflow failed:', error);
    res.status(500).json({
      success: false,
      error: 'Search workflow execution failed',
      message: error instanceof Error ? error.message : 'Unknown error occurred'
    });
  }
});

// Subreddit autocomplete endpoint
app.get('/api/reddit/subreddits/search', async (req, res) => {
  try {
    const { q } = req.query;

    // Validate input
    if (!q) {
      return res.status(400).json({ 
        error: 'Query parameter is required',
        message: 'Please provide a search query in the "q" parameter'
      });
    }

    if (typeof q !== 'string') {
      return res.status(400).json({ 
        error: 'Invalid query parameter',
        message: 'Query parameter must be a string'
      });
    }

    if (q.trim().length < 2) {
      return res.json({
        success: true,
        data: []
      });
    }

    console.log(`🔍 Searching subreddits for: "${q}"`);
    
    // Search for subreddits
    const subreddits = await searchSubreddits(q.trim(), 10);
    
    console.log(`✅ Found ${subreddits.length} matching subreddits`);
    res.json({
      success: true,
      data: subreddits
    });

  } catch (error) {
    console.error('❌ Subreddit search failed:', error);
    res.status(500).json({
      success: false,
      error: 'Subreddit search failed',
      message: error instanceof Error ? error.message : 'Unknown error occurred'
    });
  }
});


app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
}); 