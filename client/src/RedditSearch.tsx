import { useState, useEffect, useRef } from 'react';

interface RedditPost {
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

interface ScoredPost {
  post: RedditPost;
  aiScore: number;
  reason: string;
}

interface SearchWorkflowResult {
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

interface SubredditSearchResult {
  display_name: string;
  title: string;
  subscribers: number;
  public_description: string;
  icon_img?: string;
}

function RedditSearch() {
  const [subreddit, setSubreddit] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [model, setModel] = useState('openai-4.1-mini');
  const [maxPosts, setMaxPosts] = useState(10);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchWorkflowResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Autocomplete state
  const [autocompleteResults, setAutocompleteResults] = useState<SubredditSearchResult[]>([]);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [autocompleteLoading, setAutocompleteLoading] = useState(false);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  // Debounce autocomplete search
  useEffect(() => {
    if (subreddit.trim().length < 2) {
      setAutocompleteResults([]);
      setShowAutocomplete(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      await searchSubreddits(subreddit.trim());
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [subreddit]);

  // Handle clicks outside autocomplete
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(event.target as Node)) {
        setShowAutocomplete(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchSubreddits = async (query: string) => {
    if (query.length < 2) return;

    setAutocompleteLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/reddit/subreddits/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();

      if (response.ok && data.success) {
        setAutocompleteResults(data.data);
        setShowAutocomplete(true);
      } else {
        setAutocompleteResults([]);
        setShowAutocomplete(false);
      }
    } catch (error) {
      console.error('Autocomplete search failed:', error);
      setAutocompleteResults([]);
      setShowAutocomplete(false);
    } finally {
      setAutocompleteLoading(false);
    }
  };

  const handleSubredditSelect = (selectedSubreddit: SubredditSearchResult) => {
    setSubreddit(selectedSubreddit.display_name);
    setShowAutocomplete(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!searchQuery.trim()) {
      setError('Please enter a search query');
      return;
    }

    if (!subreddit.trim()) {
      setError('Please enter a subreddit name');
      return;
    }

    if (!openaiKey.trim()) {
      setError('Please enter your OpenAI API key');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/reddit/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subreddit: subreddit.trim(),
          searchQuery: searchQuery.trim(),
          openaiKey: openaiKey.trim(),
          model: model,
          maxPosts,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to search Reddit posts');
      }

      if (data.success) {
        setResult(data.data);
      } else {
        throw new Error(data.message || 'Search workflow failed');
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const formatDuration = (ms: number) => {
    return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
  };

  const exampleQueries = [
    "posts where op is looking for a backend developer",
    "posts that discuss n8n",
    "posts about remote work opportunities",
    "posts asking for code review",
    "posts about React or JavaScript frameworks",
    "posts seeking technical advice or help"
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">AI-Powered Reddit Search with Scoring</h1>
      <p className="text-gray-600 mb-8">
        Search Reddit posts using natural language queries. AI will analyze each post individually, score them based on relevance, and return the top matches sorted by AI score and then Reddit popularity.
      </p>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md mb-8">
        <div className="space-y-4 mb-6">
          <div className="relative" ref={autocompleteRef}>
            <label htmlFor="subreddit" className="block text-sm font-medium text-gray-700 mb-2">
              Subreddit Name
            </label>
            <input
              type="text"
              id="subreddit"
              value={subreddit}
              onChange={(e) => setSubreddit(e.target.value)}
              onFocus={() => {
                if (autocompleteResults.length > 0) {
                  setShowAutocomplete(true);
                }
              }}
              placeholder="e.g., javascript, programming, forhire"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            
            {/* Autocomplete Dropdown */}
            {showAutocomplete && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                {autocompleteLoading ? (
                  <div className="px-3 py-2 text-sm text-gray-500 flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500 mr-2"></div>
                    Searching subreddits...
                  </div>
                ) : autocompleteResults.length > 0 ? (
                  autocompleteResults.map((result) => (
                    <button
                      key={result.display_name}
                      onClick={() => handleSubredditSelect(result)}
                      className="w-full text-left px-3 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">r/{result.display_name}</div>
                          <div className="text-xs text-gray-500 truncate">{result.title}</div>
                        </div>
                        <div className="text-xs text-gray-400 ml-2">
                          {result.subscribers.toLocaleString()} members
                        </div>
                      </div>
                    </button>
                  ))
                ) : subreddit.trim().length >= 2 && !autocompleteLoading ? (
                  <div className="px-3 py-2 text-sm text-gray-500">
                    No subreddits found for "{subreddit}"
                  </div>
                ) : null}
              </div>
            )}
          </div>
          
          <div>
            <label htmlFor="searchQuery" className="block text-sm font-medium text-gray-700 mb-2">
              Search Query (Natural Language)
            </label>
            <input
              type="text"
              id="searchQuery"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., posts where op is looking for a backend developer"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>
          
          <div>
            <label htmlFor="openaiKey" className="block text-sm font-medium text-gray-700 mb-2">
              OpenAI API Key
            </label>
            <input
              type="password"
              id="openaiKey"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Your OpenAI API key (kept secure in your browser)
            </p>
          </div>
          
          <div>
            <label htmlFor="model" className="block text-sm font-medium text-gray-700 mb-2">
              AI Model
            </label>
            <select
              id="model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            >
              <option value="openai-4.1">OpenAI 4.1 (Most capable)</option>
              <option value="openai-4.1-mini">OpenAI 4.1 Mini (Balanced)</option>
              <option value="openai-4.1-nano">OpenAI 4.1 Nano (Fastest)</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Choose the AI model to use for analysis
            </p>
          </div>
          
          <div>
            <label htmlFor="maxPosts" className="block text-sm font-medium text-gray-700 mb-2">
              Max Posts to Analyze
            </label>
            <input
              type="number"
              id="maxPosts"
              value={maxPosts}
              onChange={(e) => setMaxPosts(parseInt(e.target.value) || 10)}
              min="1"
              max="100"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Number of most recent posts to analyze with AI (controls cost)
            </p>
          </div>
        </div>

        {/* Example Queries */}
        <div className="mb-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Example queries:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {exampleQueries.map((query, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setSearchQuery(query)}
                className="text-left text-sm text-blue-600 hover:text-blue-800 hover:underline p-1 rounded"
                disabled={loading}
              >
                "{query}"
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-500 text-white px-6 py-2 rounded-md hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {loading ? 'Searching...' : 'Search Posts'}
        </button>
      </form>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-6">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 rounded-md mb-6">
          <div className="flex items-center">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-700 mr-2"></div>
            Searching posts with AI... This may take a few moments.
          </div>
        </div>
      )}

      {/* Search Results */}
      {result && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-green-50 border border-green-200 p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-green-800 mb-4">Search Results</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="font-medium">Subreddit:</span>
                <p className="text-green-700">r/{result.subreddit}</p>
              </div>
              <div>
                <span className="font-medium">Posts Analyzed:</span>
                <p className="text-green-700">{result.maxPostsAnalyzed || result.totalPostsFromLastWeek}</p>
              </div>
              <div>
                <span className="font-medium">Scored Posts:</span>
                <p className="text-green-700">{result.scoredPosts.length}</p>
              </div>
              <div>
                <span className="font-medium">Total Time:</span>
                <p className="text-green-700">{formatDuration(result.executionTime)}</p>
              </div>
            </div>
            <div className="mt-4 text-sm">
              <span className="font-medium">Search Query:</span>
              <p className="text-green-700 italic">"{result.searchQuery}"</p>
            </div>
            <div className="mt-2 text-sm">
              <span className="font-medium">AI Search Time:</span>
              <p className="text-green-700">{formatDuration(result.searchExecutionTime)}</p>
            </div>
          </div>

          {/* Matching Posts */}
          {result.scoredPosts.length > 0 ? (
            <div>
              <h3 className="text-lg font-semibold mb-4">
                All Posts with AI Scores 
                <span className="text-sm font-normal text-gray-600 ml-2">
                  (sorted by AI score, then popularity)
                </span>
              </h3>
              <div className="space-y-4">
                {result.scoredPosts.map((scoredPost, index) => (
                  <div key={scoredPost.post.id} className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-gray-900 flex-1 mr-4">
                        <a 
                          href={`https://reddit.com${scoredPost.post.permalink}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {scoredPost.post.title}
                        </a>
                      </h4>
                      <div className="text-sm text-gray-600 flex items-center space-x-4">
                        <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                          AI: {scoredPost.aiScore}
                        </span>
                        <span>↑ {scoredPost.post.score}</span>
                        <span>💬 {scoredPost.post.num_comments}</span>
                      </div>
                    </div>
                    <div className="text-sm text-gray-600 mb-2">
                      by u/{scoredPost.post.author} • {formatDate(scoredPost.post.created_utc)} • {Math.round(scoredPost.post.upvote_ratio * 100)}% upvoted
                    </div>
                    <div className="text-sm text-blue-700 mb-2 p-2 bg-blue-50 rounded italic">
                      <strong>AI Reasoning:</strong> {scoredPost.reason}
                    </div>
                    {scoredPost.post.selftext && (
                      <div className="text-sm text-gray-700 mt-2 p-2 bg-gray-50 rounded">
                        {scoredPost.post.selftext.length > 300 
                          ? `${scoredPost.post.selftext.substring(0, 300)}...` 
                          : scoredPost.post.selftext
                        }
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-md">
              No posts were analyzed. Try a different subreddit or time range.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default RedditSearch;