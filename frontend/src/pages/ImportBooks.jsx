import React, { useState } from 'react';
import integrationService from '../api/integration';
import { Link } from 'react-router-dom';

const ImportBooks = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;
    
    try {
      setLoading(true);
      const data = await integrationService.searchExternal(query);
      setResults(data);
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to fetch from Open Library');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async (bookData) => {
    try {
      setImportingId(bookData.openLibraryId);
      await integrationService.importBook(bookData);
      alert(`Successfully imported: ${bookData.title}`);
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to import book');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Import from Open Library</h1>
        <Link to="/admin/books" className="text-indigo-600 hover:underline">
          Back to Manage Books
        </Link>
      </div>

      <form onSubmit={handleSearch} className="mb-8 flex gap-4">
        <input 
          type="text" 
          placeholder="Search Open Library by title, author, or ISBN..." 
          className="border p-2 rounded flex-grow max-w-2xl"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button 
          type="submit" 
          className="bg-indigo-600 text-white px-6 py-2 rounded hover:bg-indigo-700"
          disabled={loading}
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {results.map((book) => (
            <div key={book.openLibraryId} className="border rounded-lg p-4 shadow bg-white flex flex-col">
              <h2 className="font-semibold text-lg line-clamp-1 mb-1">{book.title}</h2>
              <p className="text-sm text-gray-500 mb-2">{book.authors.join(', ')}</p>
              
              <div className="text-xs space-y-1 mb-4 flex-grow">
                <p><span className="font-medium">ISBN:</span> {book.isbn || 'N/A'}</p>
                <p><span className="font-medium">Published:</span> {book.publicationYear || 'N/A'}</p>
                <p><span className="font-medium">Categories:</span> {book.categories.join(', ') || 'N/A'}</p>
              </div>

              <button 
                onClick={() => handleImport(book)}
                disabled={importingId === book.openLibraryId}
                className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 disabled:bg-green-400 mt-2"
              >
                {importingId === book.openLibraryId ? 'Importing...' : 'Import to Library'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ImportBooks;
