import jwt from "jsonwebtoken";

// Session helpers shared by customer and vendor registration flows. Tokens are
// persisted by the clients and renewed when an authenticated account is reopened.
const createSessionToken = (user) => jwt.sign(
    { id: user._id.toString(), role: user.role || "customer" },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "90d" }
);

const publicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role || "customer"
});

export { createSessionToken, publicUser };
