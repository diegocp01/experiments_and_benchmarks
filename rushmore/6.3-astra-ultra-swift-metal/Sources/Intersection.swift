import simd

/// Immutable, double-sided acceleration structure for the mountain geometry.
/// Leaves contain triangles in Morton order. A missed box jumps over its full
/// subtree, so neither picking nor the clearance check needs a traversal stack.
final class RockQuery {
    private typealias D3 = SIMD3<Double>

    private struct Entry {
        var code: UInt32
        var offset: UInt32
    }

    private struct Node {
        var lo = V3(repeating: .infinity)
        var hi = V3(repeating: -.infinity)
        var skip: Int32 = 0
        var start: Int32 = 0
        var end: Int32 = 0
    }

    private let positions: [V3]
    private let indices: [UInt32]
    private var order: [Entry]
    private var tree: [Node] = []

    init(_ mesh: Mesh) {
        positions = mesh.vertices.map(\.p)
        indices = mesh.indices
        order = Self.ordered(positions, indices)
        if !order.isEmpty {
            tree.reserveCapacity(order.count / 5 + 1)
            _ = build(0, order.count)
        }
    }

    // Spread a ten-bit coordinate into every third bit of a spatial key.
    private static func spread(_ x: Float) -> UInt32 {
        var a = UInt32(x) & 0x3ff
        a = (a | a << 16) & 0x030000ff
        a = (a | a <<  8) & 0x0300f00f
        a = (a | a <<  4) & 0x030c30c3
        return (a | a << 2) & 0x09249249
    }

    private static func ordered(_ p: [V3], _ idx: [UInt32]) -> [Entry] {
        guard let first = p.first else { return [] }
        var lo = first, hi = first
        for v in p {
            lo = simd_min(lo, v)
            hi = simd_max(hi, v)
        }
        let scale = V3(repeating: 1024) / simd_max(hi - lo, V3(repeating: 1e-6))
        var entries = [Entry]()
        entries.reserveCapacity(idx.count / 3)
        for t in 0..<(idx.count / 3) {
            let i = 3 * t
            let sum = p[Int(idx[i])] + p[Int(idx[i+1])] + p[Int(idx[i+2])]
            let c = simd_clamp((sum / 3 - lo) * scale, .zero, V3(repeating: 1023))
            let code = spread(c.x) | (spread(c.y) << 1) | (spread(c.z) << 2)
            entries.append(Entry(code: code, offset: UInt32(i)))
        }

        // Three stable counting passes instead of sorting millions of keys by comparison.
        var buffer = [Entry](repeating: Entry(code: 0, offset: 0), count: entries.count)
        for shift in [0, 10, 20] {
            var bins = [Int](repeating: 0, count: 1024)
            for e in entries { bins[Int((e.code >> shift) & 1023)] += 1 }
            var next = 0
            for i in bins.indices {
                let count = bins[i]
                bins[i] = next
                next += count
            }
            for e in entries {
                let bin = Int((e.code >> shift) & 1023)
                buffer[bins[bin]] = e
                bins[bin] += 1
            }
            swap(&entries, &buffer)
        }
        return entries
    }

    private func build(_ start: Int, _ end: Int) -> Node {
        let index = tree.count
        var node = Node()
        tree.append(node)
        if end - start <= 16 {
            node.start = Int32(start)
            node.end = Int32(end)
            for i in start..<end {
                let j = Int(order[i].offset)
                for k in j..<(j+3) {
                    let v = positions[Int(indices[k])]
                    node.lo = simd_min(node.lo, v)
                    node.hi = simd_max(node.hi, v)
                }
            }
        } else {
            // The highest differing bit identifies the next spatial half-plane.
            let bits = order[start].code ^ order[end - 1].code
            var mid = (start + end) / 2
            if bits != 0 {
                let mask = UInt32(1) << (31 - bits.leadingZeroBitCount)
                var a = start, b = end - 1
                while b > a + 1 {
                    let m = (a + b) / 2
                    if order[m].code & mask == 0 { a = m } else { b = m }
                }
                mid = b
            }
            let left = build(start, mid), right = build(mid, end)
            node.lo = simd_min(left.lo, right.lo)
            node.hi = simd_max(left.hi, right.hi)
        }
        node.skip = Int32(tree.count)
        tree[index] = node
        return node
    }

    /// Shearing the ray onto the dominant axis gives adjacent triangles
    /// identical edge tests, including when the cursor is on a shared edge.
    private struct Ray {
        let origin: D3
        let inverse: D3
        let x: Int, y: Int, z: Int
        let sx: Double, sy: Double

        init(_ o: V3, _ d: V3) {
            origin = D3(o)
            // A finite reciprocal keeps slab tests well-defined for parallel rays.
            func inv(_ f: Float) -> Double { f == 0 ? 1e150 : 1 / Double(f) }
            inverse = D3(inv(d.x), inv(d.y), inv(d.z))
            let a = simd_abs(d)
            z = a.x > a.y ? (a.x > a.z ? 0 : 2) : (a.y > a.z ? 1 : 2)
            x = (z + 1) % 3
            y = (z + 2) % 3
            sx = Double(d[x]) / Double(d[z])
            sy = Double(d[y]) / Double(d[z])
        }

        func distance(_ p: V3, _ q: V3, _ r: V3) -> Double {
            let a = D3(p) - origin, b = D3(q) - origin, c = D3(r) - origin
            let ax = a[x] - sx * a[z], ay = a[y] - sy * a[z]
            let bx = b[x] - sx * b[z], by = b[y] - sy * b[z]
            let cx = c[x] - sx * c[z], cy = c[y] - sy * c[z]
            let u = bx * cy - by * cx
            let v = cx * ay - cy * ax
            let w = ax * by - ay * bx
            if min(u, v, w) < 0 && max(u, v, w) > 0 { return -1 }
            let det = u + v + w
            if det == 0 { return -1 }
            return (u * a[z] + v * b[z] + w * c[z]) * inverse[z] / det
        }
    }

    /// The direction must be normalized for the result and limit to be in metres.
    func hit(from origin: V3, direction: V3, limit: Float) -> Float? {
        guard limit > 0, length_squared(direction) > 0 else { return nil }
        let ray = Ray(origin, direction)
        var best = Double(limit), found = false
        var i = 0
        while i < tree.count {
            let node = tree[i]
            let a = (D3(node.lo) - ray.origin - 1e-8) * ray.inverse
            let b = (D3(node.hi) - ray.origin + 1e-8) * ray.inverse
            let enter = simd_reduce_max(simd_min(a, b))
            let leave = simd_reduce_min(simd_max(a, b))
            if max(enter, 0) > min(leave, best) {
                i = Int(node.skip)
                continue
            }
            for k in Int(node.start)..<Int(node.end) {
                let t = Int(order[k].offset)
                let d = ray.distance(positions[Int(indices[t])], positions[Int(indices[t+1])], positions[Int(indices[t+2])])
                if d > 0 && d <= best {
                    found = true
                    best = d
                }
            }
            i += 1
        }
        return found ? Float(best) : nil
    }

    private static func closest(_ p: D3, _ a: D3, _ b: D3, _ c: D3) -> D3 {
        let ab = b - a, ac = c - a, ap = p - a
        let n = cross(ab, ac), nn = dot(n, n)
        if nn > 0 {
            let u = dot(cross(ap, ac), n), v = dot(cross(ab, ap), n)
            if u >= 0 && v >= 0 && u + v <= nn {
                return p - n * (dot(ap, n) / nn)
            }
        }
        // This also covers zero-area triangles along seams.
        func edge(_ o: D3, _ e: D3) -> D3 {
            let l = dot(e, e)
            return l == 0 ? o : o + e * min(1, max(0, dot(p - o, e) / l))
        }
        let x = edge(a, ab), y = edge(a, ac), z = edge(b, c - b)
        let q = length_squared(p - x) < length_squared(p - y) ? x : y
        return length_squared(p - q) < length_squared(p - z) ? q : z
    }

    func nearest(to p: V3, within radius: Float) -> V3? {
        guard radius >= 0 else { return nil }
        let center = D3(p)
        var best2 = Double(radius) * Double(radius)
        var answer: V3?
        var i = 0
        while i < tree.count {
            let node = tree[i]
            let delta = simd_max(.zero, simd_max(D3(node.lo) - center, center - D3(node.hi)))
            if length_squared(delta) > best2 {
                i = Int(node.skip)
                continue
            }
            for k in Int(node.start)..<Int(node.end) {
                let t = Int(order[k].offset)
                let q = Self.closest(center, D3(positions[Int(indices[t])]),
                                     D3(positions[Int(indices[t+1])]), D3(positions[Int(indices[t+2])]))
                let dist2 = length_squared(center - q)
                if dist2 <= best2 {
                    best2 = dist2
                    answer = V3(q)
                }
            }
            i += 1
        }
        return answer
    }
}
