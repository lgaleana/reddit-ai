import { 
  fetchRedditPosts, 
  filterPostsFromLastWeek,
  getOneWeekAgoTimestamp,
  type RedditPost 
} from './reddit-client.js';
import { searchRedditPosts, type ScoredPost } from './openai-client.js';

export interface SearchWorkflowResult {
  subreddit: string;
  searchQuery: string;
  totalPostsCollected: number;
  totalPostsFromLastWeek: number;
  scoredPosts: ScoredPost[];
  maxPostsAnalyzed?: number;
  timeRange: {
    from: string;
    to: string;
  };
  executionTime: number;
  searchExecutionTime: number;
}

/**
 * Main search workflow: Search for specific posts in a Reddit subreddit using AI with scoring
 * This workflow will:
 * 1. Fetch recent posts from a subreddit (automatically determines how many pages to fetch)
 * 2. Filter posts from the last week
 * 3. Limit to the most recent N posts for analysis (to control costs)
 * 4. Use OpenAI to find posts matching the search query with AI scoring
 * 5. Sort by AI score then Reddit popularity and return all matching results
 * 
 * @param subreddit - The subreddit name (without r/)
 * @param searchQuery - Natural language search query (e.g., "posts where op is looking for a backend developer")
 * @param openaiKey - OpenAI API key
 * @param model - OpenAI model to use (openai-4.1, openai-4.1-mini, openai-4.1-nano)
 * @param maxPosts - Maximum number of posts to analyze (default: 10, max: 100)
 * @returns Promise with search workflow results
 */
export async function searchRedditPostsWorkflow(
  subreddit: string,
  searchQuery: string,
  openaiKey: string,
  model: string,
  maxPosts: number = 10
): Promise<SearchWorkflowResult> {
  const startTime = Date.now();
  const oneWeekAgo = getOneWeekAgoTimestamp();
  
  console.log(`🚀 Starting Reddit search workflow with AI scoring`);
  console.log(`📍 Subreddit: r/${subreddit}`);
  console.log(`🔍 Search query: "${searchQuery}"`);
  console.log(`🤖 OpenAI model: ${model}`);
  console.log(`📅 Looking for posts from last week (since ${new Date(oneWeekAgo * 1000).toISOString()})`);
  console.log(`🔢 Max posts to analyze: ${maxPosts}`);
  console.log(`📄 Will fetch posts until we reach posts older than one week`);

  // Step 1: Validate inputs
  if (!subreddit || typeof subreddit !== 'string') {
    throw new Error('Subreddit name is required and must be a string');
  }

  if (!searchQuery || typeof searchQuery !== 'string') {
    throw new Error('Search query is required and must be a string');
  }

  if (!openaiKey || typeof openaiKey !== 'string') {
    throw new Error('OpenAI API key is required and must be a string');
  }

  if (!model || typeof model !== 'string') {
    throw new Error('Model is required and must be a string');
  }

  if (maxPosts && (maxPosts < 1 || maxPosts > 100)) {
    throw new Error('maxPosts must be between 1 and 100');
  }

  // Remove 'r/' prefix if provided
  const cleanSubreddit = subreddit.replace(/^r\//, '');
  console.log(`🧹 Using clean subreddit name: ${cleanSubreddit}`);

  // Step 2: Collect recent posts from Reddit API (fetch until we get posts older than one week)
  let allPosts: RedditPost[] = [];
  let after: string | undefined;
  let pageCount = 0;
  let shouldContinue = true;
  const maxPages = 10; // Safety limit to prevent infinite loops

  while (shouldContinue && pageCount < maxPages) {
    pageCount++;
    console.log(`📖 Fetching page ${pageCount} (auto-stopping when reaching old posts)`);

    try {
      const response = await fetchRedditPosts(cleanSubreddit, 100, after);
      const posts = response.data.children.map(child => child.data);
      
      // Check if we've reached posts older than one week
      const oldestPostTime = Math.min(...posts.map(post => post.created_utc));
      if (oldestPostTime < oneWeekAgo) {
        console.log(`⏰ Reached posts older than one week on page ${pageCount}, stopping pagination`);
        // Still add posts from this page, but we'll filter them later
        allPosts.push(...posts);
        shouldContinue = false;
      } else {
        allPosts.push(...posts);
      }

      // Check if there are more pages
      after = response.data.after || undefined;
      if (!after) {
        console.log(`📄 No more pages available after page ${pageCount}`);
        shouldContinue = false;
      }

      // Add a small delay to be respectful to Reddit's API
      if (shouldContinue) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }

    } catch (error) {
      console.error(`❌ Error fetching page ${pageCount}:`, error);
      throw error;
    }
  }

  console.log(`📊 Collected ${allPosts.length} total posts from ${pageCount} pages`);

  // Step 3: Filter posts to only include those from last week
  const postsFromLastWeek = filterPostsFromLastWeek(allPosts);
  console.log(`📅 Filtered to ${postsFromLastWeek.length} posts from last week`);

  // Step 4: Limit posts to analyze (take most recent posts first, sorted by creation time)
  const postsToAnalyze = postsFromLastWeek
    .sort((a, b) => b.created_utc - a.created_utc) // Sort by creation time, newest first
    .slice(0, maxPosts);
  
  console.log(`🔍 Limited to ${postsToAnalyze.length} most recent posts for analysis (out of ${postsFromLastWeek.length} from last week)`);

  // Step 5: Use OpenAI to search for matching posts with scoring and sorting
  console.log(`🤖 Starting AI search for matching posts with scoring...`);
  const searchResults = await searchRedditPosts(searchQuery, postsToAnalyze, openaiKey, model);

  // Step 6: Calculate execution time
  const executionTime = Date.now() - startTime;

  // Step 7: Prepare workflow result
  const result: SearchWorkflowResult = {
    subreddit: cleanSubreddit,
    searchQuery,
    totalPostsCollected: allPosts.length,
    totalPostsFromLastWeek: postsFromLastWeek.length,
    scoredPosts: searchResults.scoredPosts,
    maxPostsAnalyzed: maxPosts,
    timeRange: {
      from: new Date(oneWeekAgo * 1000).toISOString(),
      to: new Date().toISOString(),
    },
    executionTime,
    searchExecutionTime: searchResults.executionTime,
  };

  console.log(`✅ Search workflow completed successfully in ${executionTime}ms`);
  console.log(`📈 Scored ${result.scoredPosts.length} posts out of ${postsToAnalyze.length} posts analyzed`);
  console.log(`🎯 AI search took ${searchResults.executionTime}ms`);
  console.log(`📊 Posts sorted by AI score (desc), then Reddit popularity (desc)`);

  return result;
}

