# Reddit API Integration Guide

## Current Status

✅ **Workflow Implementation**: Complete  
✅ **Demo Mode**: Fully functional with realistic mock data  
❌ **Live Reddit API**: Blocked due to authentication requirements  

## The Challenge

Reddit blocks automated requests to their public JSON endpoints (like `/r/subreddit/new.json`) without proper authentication. This is a common protective measure against bot abuse and scraping.

### Error Encountered
```
Request failed with status code 403
```

Reddit returns a "Blocked" status with their anti-bot page, even with realistic browser headers.

## Solutions for Production Use

### 1. Reddit API Authentication (Recommended)

To access Reddit's API in production, you need:

1. **Reddit App Registration**:
   - Create a Reddit account
   - Go to https://www.reddit.com/prefs/apps
   - Create a new "script" type application
   - Get your `client_id` and `client_secret`

2. **OAuth2 Implementation**:
   ```bash
   # Add environment variables
   REDDIT_CLIENT_ID=your_client_id
   REDDIT_CLIENT_SECRET=your_client_secret  
   REDDIT_USER_AGENT=YourApp/1.0 by YourUsername
   ```

3. **Authentication Flow**:
   ```typescript
   // Get access token
   const authResponse = await axios.post('https://www.reddit.com/api/v1/access_token', 
     'grant_type=client_credentials', {
       auth: {
         username: process.env.REDDIT_CLIENT_ID,
         password: process.env.REDDIT_CLIENT_SECRET
       },
       headers: {
         'User-Agent': process.env.REDDIT_USER_AGENT
       }
     }
   );
   
   // Use token for API requests
   const apiResponse = await axios.get('https://oauth.reddit.com/r/subreddit/new', {
     headers: {
       'Authorization': `Bearer ${authResponse.data.access_token}`,
       'User-Agent': process.env.REDDIT_USER_AGENT
     }
   });
   ```

### 2. Alternative Data Sources

- **Reddit Data Exports**: Some services provide Reddit data dumps
- **Third-party APIs**: Services like Pushshift (when available)
- **Web Scraping with Proxy Rotation**: More complex but possible

### 3. Rate Limiting Considerations

Reddit's API has strict rate limits:
- 60 requests per minute for authenticated apps
- Must include proper User-Agent
- Respect retry-after headers

## Current Demo Mode

Our implementation includes a fully functional demo mode that:

✅ Generates realistic Reddit post data  
✅ Simulates the complete workflow  
✅ Filters posts by date (last 7 days)  
✅ Shows execution time and statistics  
✅ Provides identical output structure to real API  

### Demo Features:
- **Realistic Data**: Posts with proper titles, authors, scores, comments
- **Date Filtering**: Only shows posts from the last week
- **Pagination Simulation**: Respects maxPages parameter
- **Subject Adaptation**: Tailors content to the requested subreddit
- **Performance Metrics**: Shows realistic execution times

## Testing the Workflow

### Demo Mode (Recommended for Testing)
```bash
curl -X POST http://localhost:3001/api/reddit/last-week-posts \
  -H "Content-Type: application/json" \
  -d '{"subreddit": "programming", "maxPages": 2, "demoMode": true}'
```

### Live API Mode (Will fail without authentication)
```bash
curl -X POST http://localhost:3001/api/reddit/last-week-posts \
  -H "Content-Type: application/json" \
  -d '{"subreddit": "programming", "maxPages": 2, "demoMode": false}'
```

## Next Steps for Production

1. **Register Reddit App**: Get official API credentials
2. **Implement OAuth2**: Add authentication to reddit-client.ts
3. **Handle Rate Limits**: Add queuing and retry logic
4. **Error Handling**: Improve error messages for different failure modes
5. **Caching**: Consider caching to reduce API calls

## User Instructions

**For Testing**: Always use Demo Mode to see how the workflow functions.

**For Production**: You'll need to:
1. Create a Reddit developer account
2. Register your application
3. Add authentication credentials to your environment
4. Modify the code to use OAuth2 authentication

The workflow architecture is complete and ready - it just needs proper Reddit API authentication for live data access.