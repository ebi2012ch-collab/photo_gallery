import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import CloudyShell from '../components/cloudy/CloudyShell';
import PhotoCard from '../components/PhotoCard';
import { Loader } from 'lucide-react';
import toast from 'react-hot-toast';

const MyPhotos = () => {
  const { user } = useAuth();
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyPhotos();
  }, []);

  const fetchMyPhotos = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/photos', {
        params: { userId: user.id, limit: 100 }
      });
      setPhotos(response.data.photos);
    } catch (error) {
      toast.error('Failed to load your photos');
      console.error('Error fetching photos:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <CloudyShell activeTab="my-photos" onDataChanged={fetchMyPhotos}>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">My Photos</h1>
        <p className="text-xs text-slate-500 mt-1">
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'} in your collection
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader className="h-8 w-8 animate-spin text-[#16B9DC]" />
        </div>
      ) : photos.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center shadow-xs">
          <p className="text-slate-500 text-sm">You haven't uploaded any photos yet</p>
          <p className="text-slate-400 text-xs mt-1">Click Upload to start sharing your moments!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {photos.map((photo) => (
            <PhotoCard key={photo.id} photo={photo} />
          ))}
        </div>
      )}
    </CloudyShell>
  );
};

export default MyPhotos;
