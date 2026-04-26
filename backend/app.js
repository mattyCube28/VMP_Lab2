const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

let users = [
    { id: 1, username: 'Олексій (Слухач)', role: 'listener' },
    { id: 2, username: 'Марія (Завантажувач)', role: 'uploader' },
    { id: 3, username: 'Адмін', role: 'admin' }
];

let tracks = [
    { id: 1, title: 'Демо Трек', artist: 'Система', genre: 'Lofi', url: 'uploads/sample.mp3' }
];

let playlists = [
    { id: 1, name: 'Мій Обране', userId: 1, trackIds: [1] }
];

let analytics = [];
let reviews = []; 

app.get('/api/tracks', (req, res) => {
    const { genre } = req.query;
    if (genre && genre !== 'Всі') {
        return res.json(tracks.filter(t => t.genre === genre));
    }
    res.json(tracks);
});

app.post('/api/upload', upload.single('audio'), (req, res) => {
    const { title, artist, genre, userId } = req.body;
    const user = users.find(u => u.id === parseInt(userId));
    
    if (!user || user.role === 'listener') {
        return res.status(403).json({ error: 'Немає прав для завантаження' });
    }

    const newTrack = {
        id: tracks.length + 1,
        title,
        artist,
        genre,
        url: req.file.path.replace(/\\/g, '/'), 
        fileName: req.file.originalname
    };
    tracks.push(newTrack);
    res.status(201).json(newTrack);
});

// 3. Справжнє скачування файлу [Рівень 2]
app.get('/api/download/:id', (req, res) => {
    const track = tracks.find(t => t.id === parseInt(req.params.id));
    if (!track) return res.status(404).send('Файл не знайдено');
    
    const filePath = path.join(__dirname, track.url);
    res.download(filePath, track.fileName || `${track.title}.mp3`);
});

app.get('/api/playlists', (req, res) => res.json(playlists));

app.post('/api/playlists', (req, res) => {
    const { name, userId } = req.body;
    const newPlaylist = { id: playlists.length + 1, name, userId, trackIds: [] };
    playlists.push(newPlaylist);
    res.status(201).json(newPlaylist);
});

app.post('/api/playlists/:id/add', (req, res) => {
    const playlist = playlists.find(p => p.id === parseInt(req.params.id));
    const { trackId } = req.body;
    if (playlist && !playlist.trackIds.includes(trackId)) {
        playlist.trackIds.push(trackId);
        return res.json(playlist);
    }
    res.status(400).send('Помилка додавання');
});

// 5. Відгуки [Рівень 3]
app.get('/api/reviews/:trackId', (req, res) => {
    res.json(reviews.filter(r => r.trackId === parseInt(req.params.trackId)));
});

app.post('/api/reviews', (req, res) => {
    const { trackId, userId, text } = req.body;
    const user = users.find(u => u.id === userId);
    const newReview = { id: reviews.length + 1, trackId, userId, username: user.username, text, date: new Date() };
    reviews.push(newReview);
    res.status(201).json(newReview);
});

app.post('/api/log', (req, res) => {
    analytics.push({ ...req.body, timestamp: new Date() });
    res.sendStatus(200);
});

app.get('/api/admin/analytics', (req, res) => {
    const enrichedAnalytics = analytics.map(log => {
        const user = users.find(u => u.id === log.userId);
        const track = tracks.find(t => t.id === log.trackId);
        return {
            ...log,
            username: user ? user.username : 'Невідомий користувач',
            trackTitle: track ? `${track.artist} - ${track.title}` : 'Видалений/Невідомий трек'
        };
    });
    res.json(enrichedAnalytics);
});

app.listen(5000, () => console.log('Server running on port 5000'));