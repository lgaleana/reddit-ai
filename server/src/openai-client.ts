import OpenAI from 'openai';
import { type RedditPost } from './reddit-client.js';

// Interface for posts with AI scoring
export interface ScoredPost {
  post: RedditPost;
  aiScore: number;
  reason: string;
}

// Valid OpenAI model names (mapping user-friendly names to actual API model names)
const MODEL_MAPPING: Record<string, string> = {
  'openai-4.1': 'gpt-4o',
  'openai-4.1-mini': 'gpt-4o-mini', 
  'openai-4.1-nano': 'gpt-4o-mini' // Using gpt-4o-mini as the closest to nano
};

export const VALID_MODELS = Object.keys(MODEL_MAPPING);

/**
 * Create OpenAI client with custom API key
 * @param apiKey - Custom OpenAI API key
 * @returns OpenAI client instance
 */
function createOpenAIClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey: apiKey,
  });
}

/**
 * Validate and map model name to actual OpenAI model
 * @param model - User-provided model name
 * @returns Mapped OpenAI model name
 */
function validateAndMapModel(model: string): string {
  if (!VALID_MODELS.includes(model)) {
    throw new Error(`Invalid model "${model}". Valid models are: ${VALID_MODELS.join(', ')}`);
  }
  const mappedModel = MODEL_MAPPING[model];
  if (!mappedModel) {
    throw new Error(`No mapping found for model "${model}"`);
  }
  return mappedModel;
}

/**
 * Generate a search prompt for analyzing a single post
 * @param searchQuery - User's search query (e.g., "posts where op is looking for a backend developer")
 * @param post - Single post to analyze
 * @returns Formatted prompt for OpenAI
 */
function generateSinglePostPrompt(searchQuery: string, post: RedditPost): string {
  return `You are a Reddit post analyzer. Given a search query and a Reddit post, determine if the post matches the search criteria and provide a relevance score.

Search Query: "${searchQuery}"

Post to analyze:
Title: ${post.title}
Author: ${post.author}
Content: ${post.selftext || '[No text content]'}
Score: ${post.score} | Comments: ${post.num_comments}

Instructions:
1. Analyze the post's title and content carefully
2. Determine if the post matches the search query
3. Consider context, intent, and meaning - not just keyword matching
4. Provide a relevance score from 0-100 (100 = perfect match, 0 = completely irrelevant)

Response format: {"score": 0-100, "reason": "brief explanation of the relevance score and reasoning"}`;
}

/**
 * Analyze a single post using OpenAI
 * @param searchQuery - Natural language search query
 * @param post - Single post to analyze
 * @param index - Post index for logging
 * @param total - Total number of posts for logging
 * @param openaiClient - OpenAI client instance
 * @param model - OpenAI model to use
 * @returns Promise with analysis result
 */
async function analyzeSinglePost(
  searchQuery: string,
  post: RedditPost,
  index: number,
  total: number,
  openaiClient: OpenAI,
  model: string
): Promise<{ post: RedditPost; reason: string; score: number } | null> {
  console.log(`🔍 Analyzing post ${index + 1}/${total}: "${post.title.substring(0, 50)}..."`);

  try {
    const prompt = generateSinglePostPrompt(searchQuery, post);
    
    const response = await openaiClient.chat.completions.create({
      model: model,
      messages: [
        { role: 'user', content: prompt }
      ],
      temperature: 0.1, // Low temperature for consistent results
      max_tokens: 250, // Increased slightly for score reasoning
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      console.log(`⚠️  No response from OpenAI for post ${index + 1}`);
      return null;
    }

    // Parse the JSON response
    const result = JSON.parse(content);
    const score = Math.max(0, Math.min(100, parseInt(result.score) || 0)); // Ensure score is 0-100
    const reason = result.reason || 'No reason provided';
    
    console.log(`📊 Post ${index + 1} scored: ${score}/100 - ${reason}`);

    return { post, reason, score };

  } catch (error) {
    console.error(`❌ Error analyzing post ${index + 1}:`, error);
    return null;
  }
}

/**
 * Use OpenAI to find posts that match a search query with scoring
 * This function analyzes each post individually using parallel processing for better performance
 * @param searchQuery - Natural language search query
 * @param posts - Array of Reddit posts to search through
 * @param openaiKey - OpenAI API key
 * @param model - OpenAI model to use
 * @returns Promise with array of scored matching posts, sorted by AI score then Reddit popularity
 */
export async function findMatchingPostsWithScores(
  searchQuery: string, 
  posts: RedditPost[],
  openaiKey: string,
  model: string
): Promise<ScoredPost[]> {
  console.log(`🤖 Using OpenAI to search for: "${searchQuery}"`);
  console.log(`🤖 Using model: ${model}`);
  console.log(`📊 Analyzing ${posts.length} posts (parallelized individual analysis with scoring)`);

  if (!openaiKey) {
    throw new Error('OpenAI API key is required');
  }

  // Validate and map model
  const actualModel = validateAndMapModel(model);
  console.log(`🔧 Mapped model "${model}" to "${actualModel}"`);

  // Create OpenAI client with custom key
  const openaiClient = createOpenAIClient(openaiKey);

  if (posts.length === 0) {
    console.log(`⚠️  No posts to analyze`);
    return [];
  }

  // Filter out any undefined posts
  const validPosts = posts.filter((post, index) => {
    if (!post) {
      console.log(`⚠️  Skipping undefined post at index ${index}`);
      return false;
    }
    return true;
  });

  // Process posts in parallel batches to respect rate limits
  const batchSize = 10; // Process 10 posts concurrently
  const scoredPosts: ScoredPost[] = [];

  for (let i = 0; i < validPosts.length; i += batchSize) {
    const batch = validPosts.slice(i, i + batchSize);
    console.log(`🚀 Processing batch ${Math.floor(i / batchSize) + 1} (posts ${i + 1}-${Math.min(i + batchSize, validPosts.length)})`);

    // Create promises for parallel processing
    const batchPromises = batch.map((post, batchIndex) => 
      analyzeSinglePost(searchQuery, post, i + batchIndex, validPosts.length, openaiClient, actualModel)
    );

    try {
      // Wait for all posts in the batch to complete
      const batchResults = await Promise.all(batchPromises);
      
      // Collect ALL posts from this batch with scores
      const batchMatches = batchResults
        .filter(result => result !== null)
        .map(result => ({
          post: result!.post,
          aiScore: result!.score,
          reason: result!.reason
        }));
      
      scoredPosts.push(...batchMatches);
      
      console.log(`✅ Batch ${Math.floor(i / batchSize) + 1} completed: ${batchMatches.length} posts scored`);

      // Add delay between batches to avoid overwhelming the API
      if (i + batchSize < validPosts.length) {
        console.log(`⏱️  Waiting 1 second before next batch...`);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

    } catch (error) {
      console.error(`❌ Error processing batch ${Math.floor(i / batchSize) + 1}:`, error);
      // Continue with next batch instead of failing completely
    }
  }

  // Sort by AI score (descending), then by Reddit popularity/score (descending)
  const sortedPosts = scoredPosts.sort((a, b) => {
    // First sort by AI score (higher is better)
    if (a.aiScore !== b.aiScore) {
      return b.aiScore - a.aiScore;
    }
    // Then sort by Reddit score/popularity (higher is better)
    return b.post.score - a.post.score;
  });

  console.log(`🎯 Total posts scored: ${scoredPosts.length} out of ${validPosts.length}`);
  console.log(`📊 Sorted by AI score (desc), then Reddit popularity (desc)`);
  
  return sortedPosts;
}

/**
 * Search posts using OpenAI with a natural language query with scoring and sorting
 * @param searchQuery - Natural language search query
 * @param posts - Array of Reddit posts to search
 * @param openaiKey - OpenAI API key
 * @param model - OpenAI model to use
 * @param maxPosts - Maximum number of posts to return (optional)
 * @returns Promise with search results and metadata
 */
export async function searchRedditPosts(
  searchQuery: string,
  posts: RedditPost[],
  openaiKey: string,
  model: string,
  maxPosts?: number
): Promise<{
  query: string;
  totalPostsAnalyzed: number;
  scoredPosts: ScoredPost[];
  executionTime: number;
}> {
  const startTime = Date.now();
  
  console.log(`🔎 Starting Reddit post search with scoring`);
  console.log(`📝 Query: "${searchQuery}"`);
  console.log(`📊 Posts to analyze: ${posts.length}`);
  if (maxPosts) {
    console.log(`🔢 Max posts to return: ${maxPosts}`);
  }

  // Step 1: Validate inputs
  if (!searchQuery || typeof searchQuery !== 'string') {
    throw new Error('Search query is required and must be a string');
  }

  if (!Array.isArray(posts)) {
    throw new Error('Posts must be an array');
  }

  // Step 2: Use OpenAI to find matching posts with scores
  const scoredPosts = await findMatchingPostsWithScores(searchQuery, posts, openaiKey, model);

  // Step 3: Limit results if maxPosts is specified
  const limitedPosts = maxPosts ? scoredPosts.slice(0, maxPosts) : scoredPosts;

  // Step 4: Calculate execution time
  const executionTime = Date.now() - startTime;

  // Step 5: Return results
  const results = {
    query: searchQuery,
    totalPostsAnalyzed: posts.length,
    scoredPosts: limitedPosts,
    executionTime,
  };

  console.log(`✅ Search completed in ${executionTime}ms`);
  console.log(`📈 Scored ${scoredPosts.length} posts out of ${posts.length} analyzed`);
  if (maxPosts && scoredPosts.length > maxPosts) {
    console.log(`🔢 Returned top ${maxPosts} posts (limited from ${scoredPosts.length} total)`);
  }

  return results;
}