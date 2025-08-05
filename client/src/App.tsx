import { Routes, Route, Link } from 'react-router-dom'
import RedditSearch from './RedditSearch'

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-gray-900">BuildPanel Reddit Workflows</h1>
            <div className="space-x-4">
              <Link to="/" className="text-blue-600 hover:text-blue-800">Home</Link>
              <Link to="/reddit-search" className="text-blue-600 hover:text-blue-800">AI Search</Link>
            </div>
          </div>
        </div>
      </nav>

      <Routes>
        <Route path="/" element={
          <div className="p-6 max-w-6xl mx-auto">
            <h1 className="text-3xl font-bold mb-4">BuildPanel Reddit Workflows</h1>
            <p className="text-gray-600 mb-6">Test your Reddit data workflows easily with these tools.</p>
            
            <div className="bg-white p-6 rounded-lg shadow-md">
              <h2 className="text-xl font-semibold mb-3">Available Workflows</h2>
              <div className="space-y-3">
                <div className="border-l-4 border-green-500 pl-4">
                  <h3 className="font-medium">AI-Powered Reddit Search</h3>
                  <p className="text-sm text-gray-600">Search Reddit posts using natural language queries with OpenAI</p>
                  <Link 
                    to="/reddit-search" 
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    Test this workflow →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        } />
        <Route path="/reddit-search" element={<RedditSearch />} />
      </Routes>
    </div>
  )
}

export default App
