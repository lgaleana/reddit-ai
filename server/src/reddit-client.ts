import axios from 'axios';

// Reddit API configuration
const REDDIT_BASE_URL = 'https://www.reddit.com';
const REDDIT_OAUTH_URL = 'https://oauth.reddit.com';

// Cache for access token
let accessToken: string | null = null;
let tokenExpiry: number = 0;

export interface RedditPost {
  id: string;
  title: string;
  author: string;
  url: string;
  selftext: string;
  score: number;
  num_comments: number;
  created_utc: number;
  subreddit: string;
  permalink: string;
  upvote_ratio: number;
}

export interface RedditApiResponse {
  data: {
    children: Array<{
      data: RedditPost;
    }>;
    after: string | null;
  };
}

/**
 * Get Reddit OAuth2 access token
 * @returns Promise with access token
 */
async function getRedditAccessToken(): Promise<string> {
  const now = Date.now();
  
  // Return cached token if still valid (with 5 minute buffer)
  if (accessToken && tokenExpiry > now + 300000) {
    console.log(`🔑 Using cached Reddit access token`);
    return accessToken;
  }

  console.log(`🔑 Getting new Reddit access token...`);

  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  const userAgent = process.env.REDDIT_USER_AGENT;

  if (!clientId || !clientSecret || !userAgent) {
    throw new Error('Reddit API credentials not found in environment variables');
  }

  try {
    const response = await axios.post(
      `${REDDIT_BASE_URL}/api/v1/access_token`,
      'grant_type=client_credentials',
      {
        auth: {
          username: clientId,
          password: clientSecret,
        },
        headers: {
          'User-Agent': userAgent,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 30000,
      }
    );

    accessToken = response.data.access_token;
    tokenExpiry = now + (response.data.expires_in * 1000); // Convert to milliseconds
    
    console.log(`✅ Got Reddit access token, expires in ${response.data.expires_in} seconds`);
    return accessToken!;
  } catch (error) {
    console.error(`❌ Failed to get Reddit access token:`, error);
    throw new Error(`Failed to authenticate with Reddit API: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Fetch posts from a Reddit subreddit using OAuth2
 * @param subreddit - The subreddit name (without r/)
 * @param limit - Number of posts to fetch (max 100 per request)
 * @param after - Pagination token for next page
 * @returns Promise with Reddit posts data
 */
export async function fetchRedditPosts(
  subreddit: string,
  limit: number = 100,
  after?: string
): Promise<RedditApiResponse> {
  console.log(`📡 Fetching ${limit} posts from r/${subreddit}${after ? ` after ${after}` : ''}`);
  
  const token = await getRedditAccessToken();
  const url = `${REDDIT_OAUTH_URL}/r/${subreddit}/new`;
  const params = {
    limit: Math.min(limit, 100), // Reddit API limit is 100
    after: after || undefined,
  };

  try {
    const response = await axios.get<RedditApiResponse>(url, {
      params,
      headers: {
        'Authorization': `Bearer ${token}`,
        'User-Agent': process.env.REDDIT_USER_AGENT!,
      },
      timeout: 30000, // 30 seconds timeout
    });

    console.log(`✅ Successfully fetched ${response.data.data.children.length} posts from r/${subreddit}`);
    return response.data;
  } catch (error) {
    console.error(`❌ Error fetching posts from r/${subreddit}:`, error);
    throw new Error(`Failed to fetch posts from r/${subreddit}: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Calculate the timestamp for one week ago
 * @returns Unix timestamp for one week ago
 */
export function getOneWeekAgoTimestamp(): number {
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  return Math.floor(oneWeekAgo.getTime() / 1000);
}

/**
 * Filter posts to only include those from the last week
 * @param posts - Array of Reddit posts
 * @returns Filtered array of posts from last week
 */
export function filterPostsFromLastWeek(posts: RedditPost[]): RedditPost[] {
  const oneWeekAgo = getOneWeekAgoTimestamp();
  console.log(`🗓️  Filtering posts newer than ${new Date(oneWeekAgo * 1000).toISOString()}`);
  
  const filteredPosts = posts.filter(post => post.created_utc >= oneWeekAgo);
  console.log(`📋 Filtered ${filteredPosts.length} posts from last week out of ${posts.length} total posts`);
  
  return filteredPosts;
}

export interface SubredditSearchResult {
  display_name: string;
  title: string;
  subscribers: number;
  public_description: string;
  icon_img?: string;
}

export interface SubredditApiResponse {
  data: {
    children: Array<{
      data: SubredditSearchResult;
    }>;
  };
}

/**
 * Search for subreddits by name
 * @param query - Search query for subreddit names
 * @param limit - Number of results to return (max 25)
 * @returns Promise with matching subreddits
 */
export async function searchSubreddits(
  query: string,
  limit: number = 10
): Promise<SubredditSearchResult[]> {
  console.log(`🔍 Searching for subreddits matching: "${query}"`);
  
  if (!query || query.trim().length < 2) {
    console.log(`⚠️  Query too short, returning empty results`);
    return [];
  }
  
  const token = await getRedditAccessToken();
  const url = `${REDDIT_OAUTH_URL}/subreddits/search`;
  const params = {
    q: query.trim(),
    limit: Math.min(limit, 25), // Reddit API limit
    sort: 'relevance',
    type: 'sr'
  };

  try {
    const response = await axios.get<SubredditApiResponse>(url, {
      params,
      headers: {
        'Authorization': `Bearer ${token}`,
        'User-Agent': process.env.REDDIT_USER_AGENT!,
      },
      timeout: 15000, // 15 seconds timeout for search
    });

    const subreddits = response.data.data.children.map(child => child.data);
    console.log(`✅ Found ${subreddits.length} matching subreddits for "${query}"`);
    
    return subreddits;
  } catch (error) {
    console.error(`❌ Error searching subreddits for "${query}":`, error);
    throw new Error(`Failed to search subreddits: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}