const checkAuth = (req, res, next) => {
    const apiKey = req.headers['x-api-key'] || req.query.apikey;
    const validKey = process.env.API_KEY;

    if (!apiKey) {
        return res.status(401).json({ status: false, message: "API Key is required" });
    }

    if (apiKey !== validKey) {
        return res.status(403).json({ status: false, message: "Invalid API Key" });
    }

    next();
};

module.exports = checkAuth;
