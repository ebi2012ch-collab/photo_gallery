import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import CloudyShell from '../components/cloudy/CloudyShell';
import { 
  ArrowLeft, 
  Edit, 
  Trash2, 
  User, 
  Calendar, 
  Tag,
  Loader,
  Globe,
  Lock,
  Folder,
  MessageSquare,
  Send
} from 'lucide-react';

const PhotoDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [albums, setAlbums] = useState([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    tags: '',
    isPublic: true
  });

  useEffect(() => {
    fetchPhoto();
    fetchAlbums();
    fetchComments();
  }, [id]);

  const fetchPhoto = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/photos/${id}`);
      setPhoto(response.data.photo);
      setSelectedAlbumId(response.data.photo.albumId || '');
      setFormData({
        title: response.data.photo.title,
        description: response.data.photo.description || '',
        tags: response.data.photo.tags || '',
        isPublic: response.data.photo.isPublic
      });
    } catch (error) {
      toast.error('Failed to load photo');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const fetchAlbums = async () => {
    try {
      const response = await axios.get('/api/albums');
      // Filter to show only user's own albums
      const userAlbums = response.data.albums.filter(album => album.userId === user.id);
      setAlbums(userAlbums);
    } catch (error) {
      console.error('Error fetching albums:', error);
    }
  };

  const fetchComments = async () => {
    try {
      const response = await axios.get(`/api/comments/photo/${id}`);
      setComments(response.data.comments);
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      setSubmittingComment(true);
      const response = await axios.post(`/api/comments/photo/${id}`, { content: newComment });
      setComments([response.data.comment, ...comments]);
      setNewComment('');
      toast.success('Comment added');
    } catch (error) {
      toast.error(error.response?.data?.errors?.[0]?.msg || error.response?.data?.error || 'Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUpdateComment = async (commentId) => {
    if (!editingCommentText.trim()) return;
    try {
      const response = await axios.put(`/api/comments/${commentId}`, { content: editingCommentText });
      setComments(comments.map(c => (c.id === commentId ? response.data.comment : c)));
      setEditingCommentId(null);
      setEditingCommentText('');
      toast.success('Comment updated');
    } catch (error) {
      toast.error(error.response?.data?.errors?.[0]?.msg || error.response?.data?.error || 'Failed to update comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await axios.delete(`/api/comments/${commentId}`);
      setComments(comments.filter(c => c.id !== commentId));
      toast.success('Comment deleted');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to delete comment');
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`/api/photos/${id}`, formData);
      toast.success('Photo updated successfully');
      setEditing(false);
      fetchPhoto();
    } catch (error) {
      toast.error('Failed to update photo');
    }
  };

  const handleAlbumChange = async (newAlbumId) => {
    try {
      const oldAlbumId = photo.albumId;
      
      // Remove from old album if exists
      if (oldAlbumId) {
        await axios.delete(`/api/albums/${oldAlbumId}/photos/${id}`);
      }
      
      // Add to new album if selected
      if (newAlbumId) {
        await axios.post(`/api/albums/${newAlbumId}/photos/${id}`);
        toast.success('Photo added to album');
      } else {
        toast.success('Photo removed from album');
      }
      
      setSelectedAlbumId(newAlbumId);
      fetchPhoto();
    } catch (error) {
      toast.error('Failed to update album');
      console.error('Album update error:', error);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this photo?')) {
      return;
    }

    try {
      await axios.delete(`/api/photos/${id}`);
      toast.success('Photo deleted successfully');
      navigate('/my-photos');
    } catch (error) {
      toast.error('Failed to delete photo');
    }
  };

  const getImageUrl = (filepath) => {
    if (filepath?.startsWith('http')) {
      return filepath;
    }
    const apiUrl = import.meta.env.VITE_API_URL || '';
    return `${apiUrl}/${filepath?.replace(/\\/g, '/')}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <CloudyShell>
        <div className="flex justify-center items-center py-20">
          <Loader className="h-8 w-8 animate-spin text-[#16B9DC]" />
        </div>
      </CloudyShell>
    );
  }

  if (!photo) {
    return null;
  }

  const isOwner = user.id === photo.userId;

  return (
    <CloudyShell onDataChanged={fetchPhoto}>
      <button
        onClick={() => navigate(-1)}
        className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="h-5 w-5" />
        <span>Back</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Image */}
        <div className="card">
          <img
            src={getImageUrl(photo.filepath)}
            alt={photo.title}
            className="w-full h-auto"
          />
        </div>

        {/* Details */}
        <div className="space-y-6">
          {editing ? (
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input-field resize-none"
                  rows="4"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tags
                </label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.isPublic}
                  onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                />
                <label className="ml-2 block text-sm text-gray-700">
                  Public photo
                </label>
              </div>

              <div className="flex space-x-3">
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div>
                <div className="flex items-start justify-between">
                  <h1 className="text-3xl font-bold text-gray-900">{photo.title}</h1>
                  <div className="flex items-center space-x-1 text-sm">
                    {photo.isPublic ? (
                      <Globe className="h-4 w-4 text-green-600" />
                    ) : (
                      <Lock className="h-4 w-4 text-gray-600" />
                    )}
                    <span className="text-gray-600">
                      {photo.isPublic ? 'Public' : 'Private'}
                    </span>
                  </div>
                </div>
                {photo.description && (
                  <p className="text-gray-600 mt-4 whitespace-pre-wrap">
                    {photo.description}
                  </p>
                )}
              </div>

              <div className="space-y-3 border-t border-gray-200 pt-6">
                <div className="flex items-center space-x-2 text-gray-700">
                  <User className="h-5 w-5" />
                  <span className="font-medium">{photo.user?.fullName || photo.user?.username}</span>
                </div>

                <div className="flex items-center space-x-2 text-gray-600">
                  <Calendar className="h-5 w-5" />
                  <span>{formatDate(photo.createdAt)}</span>
                </div>

                {photo.album && (
                  <div className="flex items-center space-x-2 text-gray-600">
                    <Folder className="h-5 w-5" />
                    <span>Album: {photo.album.name}</span>
                  </div>
                )}

                {photo.tags && (
                  <div className="flex items-start space-x-2">
                    <Tag className="h-5 w-5 text-gray-600 mt-1" />
                    <div className="flex flex-wrap gap-2">
                      {photo.tags.split(',').map((tag, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-primary-100 text-primary-700 text-sm rounded-full"
                        >
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isOwner && (
                <>
                  {/* Album Selection */}
                  <div className="border-t border-gray-200 pt-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Add to Album
                    </label>
                    <select
                      value={selectedAlbumId}
                      onChange={(e) => handleAlbumChange(e.target.value)}
                      className="input-field max-w-md"
                    >
                      <option value="">No Album</option>
                      {albums.map((album) => (
                        <option key={album.id} value={album.id}>
                          {album.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      Select an album to organize this photo
                    </p>
                  </div>

                  <div className="flex space-x-3 border-t border-gray-200 pt-6">
                    <button
                      onClick={() => setEditing(true)}
                      className="flex items-center space-x-2 btn-primary"
                    >
                      <Edit className="h-5 w-5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={handleDelete}
                      className="flex items-center space-x-2 btn-danger"
                    >
                      <Trash2 className="h-5 w-5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Comments Section */}
      <div className="bg-white rounded-xl shadow-md p-6 mt-8">
        <div className="flex items-center space-x-2 mb-6">
          <MessageSquare className="h-5 w-5 text-primary-600" />
          <h2 className="text-xl font-bold text-gray-900">
            Comments ({comments.length})
          </h2>
        </div>

        <form onSubmit={handleAddComment} className="mb-6">
          <div className="flex space-x-3">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment..."
              maxLength={1000}
              className="input-field flex-1"
            />
            <button
              type="submit"
              disabled={submittingComment || !newComment.trim()}
              className="btn-primary flex items-center space-x-2 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{submittingComment ? 'Posting...' : 'Post'}</span>
            </button>
          </div>
        </form>

        {comments.length === 0 ? (
          <p className="text-gray-500 text-sm">No comments yet. Be the first to comment!</p>
        ) : (
          <div className="space-y-4">
            {comments.map((comment) => {
              const canEdit = comment.userId === user.id;
              const canDelete = canEdit || isOwner;
              const isEditingThis = editingCommentId === comment.id;

              return (
                <div key={comment.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-gray-900">
                        {comment.user?.fullName || comment.user?.username}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatDate(comment.createdAt)}
                      </span>
                    </div>
                    {(canEdit || canDelete) && !isEditingThis && (
                      <div className="flex items-center space-x-2">
                        {canEdit && (
                          <button
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditingCommentText(comment.content);
                            }}
                            className="text-gray-500 hover:text-primary-600 text-sm flex items-center space-x-1"
                          >
                            <Edit className="h-4 w-4" />
                            <span>Edit</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="text-gray-500 hover:text-red-600 text-sm flex items-center space-x-1"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditingThis ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editingCommentText}
                        onChange={(e) => setEditingCommentText(e.target.value)}
                        maxLength={1000}
                        className="input-field"
                      />
                      <div className="flex space-x-2">
                        <button
                          type="button"
                          onClick={() => handleUpdateComment(comment.id)}
                          className="btn-primary text-sm py-1 px-3"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommentId(null);
                            setEditingCommentText('');
                          }}
                          className="btn-secondary text-sm py-1 px-3"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-gray-700 whitespace-pre-wrap">{comment.content}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CloudyShell>
  );
};

export default PhotoDetail;
