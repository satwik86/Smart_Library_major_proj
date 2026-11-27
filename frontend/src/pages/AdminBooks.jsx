import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import bookService from '../api/books';

const AdminBooks = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    authors: '',
    isbn: '',
    totalCopies: 1
  });

  const fetchBooks = async () => {
    try {
      setLoading(true);
      const data = await bookService.getBooks();
      setBooks(data.books);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        authors: formData.authors.split(',').map(a => a.trim())
      };
      await bookService.createBook(payload);
      setShowForm(false);
      setFormData({ title: '', authors: '', isbn: '', totalCopies: 1 });
      fetchBooks();
    } catch (error) {
      console.error('Failed to create book', error);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this book?')) {
      try {
        await bookService.deleteBook(id);
        fetchBooks();
      } catch (error) {
        alert(error.response?.data?.message || 'Delete failed');
      }
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Manage Books</h1>
        <div className="space-x-4">
          <Link to="/admin/import" className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
            Import from Open Library
          </Link>
          <button 
            onClick={() => setShowForm(!showForm)} 
            className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
          >
            {showForm ? 'Cancel' : 'Add New Book'}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-gray-50 p-6 rounded shadow mb-8 max-w-xl">
          <h2 className="text-xl mb-4">Add Book</h2>
          <div className="space-y-4">
            <input 
              name="title" value={formData.title} onChange={handleInputChange} 
              placeholder="Title" required className="w-full border p-2 rounded"
            />
            <input 
              name="authors" value={formData.authors} onChange={handleInputChange} 
              placeholder="Authors (comma separated)" required className="w-full border p-2 rounded"
            />
            <input 
              name="isbn" value={formData.isbn} onChange={handleInputChange} 
              placeholder="ISBN" className="w-full border p-2 rounded"
            />
            <input 
              type="number" name="totalCopies" value={formData.totalCopies} onChange={handleInputChange} 
              placeholder="Total Copies" required min="1" className="w-full border p-2 rounded"
            />
            <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
              Save Book
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="min-w-full bg-white border">
          <thead>
            <tr className="bg-gray-100 border-b">
              <th className="py-2 px-4 text-left">Title</th>
              <th className="py-2 px-4 text-left">Authors</th>
              <th className="py-2 px-4 text-left">Available / Total</th>
              <th className="py-2 px-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {books.map(book => (
              <tr key={book._id} className="border-b hover:bg-gray-50">
                <td className="py-2 px-4">{book.title}</td>
                <td className="py-2 px-4">{book.authors.join(', ')}</td>
                <td className="py-2 px-4">{book.availableCopies} / {book.totalCopies}</td>
                <td className="py-2 px-4 text-center">
                  <button 
                    onClick={() => handleDelete(book._id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {books.length === 0 && (
              <tr>
                <td colSpan="4" className="py-4 text-center text-gray-500">No books available.</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default AdminBooks;
