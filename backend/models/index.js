const sequelize = require('../config/database');
const User = require('./User');
const Folder = require('./Folder');
const Photo = require('./Photo');
const Album = require('./Album');
const Comment = require('./Comment');

// Define associations
User.hasMany(Photo, {
  foreignKey: 'userId',
  as: 'photos',
  onDelete: 'CASCADE'
});

Photo.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

User.hasMany(Album, {
  foreignKey: 'userId',
  as: 'albums',
  onDelete: 'CASCADE'
});

Album.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

Album.hasMany(Photo, {
  foreignKey: 'albumId',
  as: 'photos'
});

Photo.belongsTo(Album, {
  foreignKey: 'albumId',
  as: 'album'
});

Album.belongsTo(Photo, {
  foreignKey: 'coverPhotoId',
  as: 'coverPhoto'
});

User.hasMany(Comment, {
  foreignKey: 'userId',
  as: 'comments',
  onDelete: 'CASCADE'
});

Comment.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

Photo.hasMany(Comment, {
  foreignKey: 'photoId',
  as: 'comments',
  onDelete: 'CASCADE'
});

Comment.belongsTo(Photo, {
  foreignKey: 'photoId',
  as: 'photo'
});

User.hasMany(Folder, {
  foreignKey: 'userId',
  as: 'folders',
  onDelete: 'CASCADE'
});

Folder.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

Folder.hasMany(Photo, {
  foreignKey: 'folderId',
  as: 'files'
});

Photo.belongsTo(Folder, {
  foreignKey: 'folderId',
  as: 'folder'
});

module.exports = {
  sequelize,
  User,
  Photo,
  Album,
  Comment,
  Folder
};
