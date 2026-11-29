---
title: "算法练习Day1——哈希"
description: "哈希相关算法练习"
pubDate: 2026-11-29
tags: ["算法"]
category: "学习笔记"
catalogNo: "NOTE.04"
draft: false
---

## 1. 什么是哈希

**哈希**是把一段数据通过哈希函数计算成一段固定长度的“指纹”，具有以下特征：

1. 确定性
2. 固定长度
3. 难逆推
4. 可能碰撞

哈希常用于**快速查找**和密码学。这里重点学习快速查找中的**哈希表**和**哈希集**——核心是用哈希函数把数据映射到固定位置，实现快速查找。

> **Gemini 补充：**
> 可以理解成“直接算出柜子编号的储物柜”。普通数组找东西要从头挨个翻（`O(n)`）；哈希函数会把你给的 Key（数字、字符串等）直接算成一个编号（比如 `"aet"` → 17 号柜），存和查都直奔 17 号柜，一步到位，所以平均只要 `O(1)`。（万一两个不同 Key 撞到同一个柜号，就叫“哈希冲突”，在那个柜子里挂条小链表一起存。）

## 2. 算法练习与思考

### 1. 两数之和

- **题目链接**：[LeetCode 1. 两数之和](https://leetcode.cn/problems/two-sum/)
- **思路**：用一遍 `for` 循环遍历数组，将已经见过的数据和其下标存进哈希表，通过在哈希表中快速查找 `target - nums[i]` 来降低时间开销。

```html-live src="/demos/leetcode_1.html" title="LeetCode 1 · 两数之和交互图解" height=460
```

`unordered_map` 常用代码：

```cpp
unordered_map<int, int> mp;   // 1. 定义：<Key类型, Value类型>

mp[key] = val;                // 2. 存入或修改

if (mp.count(key)) { ... }    // 3. 查 key 存不存在（存在返回 1，不存在返回 0，最顺手）

int idx = mp[key];            // 4. 确认存在后，直接中括号取值

for (auto& [k, v] : mp) { }   // 5. 遍历全部键值对（C++17 写法，力扣直接支持）
```

### 49. 字母异位词分组

- **题目链接**：[LeetCode 49. 字母异位词分组](https://leetcode.cn/problems/group-anagrams/description/)
- **思路**：用 `unordered_map<string, vector<string>>` 哈希表，将每个字符串拷贝成中间值并按 `a-z` 排序作为 Key，去哈希表中查找是否存在：不存在则新增键值对，存在则向对应的字符串数组末尾追加原字符串，最后遍历哈希表返回全部结果。

> **Gemini 补充：**
> 1 个 Key（`"aet"`）→ 1 个 `vector<string>` 袋子 → 袋子里装着 `["eat", "tea", "ate"]`。

```html-live title="LeetCode 49 · 字母异位词分组" src="/demos/leetcode_49.html" height=460
```

### 128. 最长连续序列

- **题目链接**：[LeetCode 128. 最长连续序列](https://leetcode.cn/problems/longest-consecutive-sequence/)
- **思路**：将数组存进哈希集（`unordered_set`）后遍历，对每个数询问哈希集中是否存在比它小 1 的数：存在说明不是连续序列的开头，直接跳过；不存在说明是开头，用 `while` 循环往后扫描比它大 1 的数字并记录连续个数。在循环外定义 `ans = 0`，每次在 `ans` 和当前长度之间取最大值存回 `ans`，最后返回。
- **为什么不用 `sort`**：因为 `sort` 的时间复杂度为 `O(n log n)`；而存入哈希集后，`for` 循环会跳过所有非起点的数字，每个数最多只被 `for` 和 `while` 各扫一遍，时间复杂度为 `O(n)`。

> **Gemini 补充：**
> 为什么 `for` 套 `while` 居然还是严格 `O(n)`？不能粗暴按“外层 `n` × 内层 `n`”算，要换个角度看：每个数字在整个程序里最多被访问几次。拿 `[1, 2, 3, 4, 100, 101]` 举个例子：外层 `for` 把这 6 个数各看 1 次；内层 `while` 只有遇到起点才进：`x = 1` 进去扫了 `2, 3, 4`，`x = 100` 进去扫了 `101`；而 `2, 3, 4, 101` 全被 `if (s.count(x - 1)) continue;` 直接跳过，一次 `while` 都不进！所以把所有轮次的 `while` 加起来，每个数最多只会被 `while` 摸到 1 次，总次数顶多 `n + n = 2n`，严格 `O(n)`。

```cpp
class Solution {
public:
    int longestConsecutive(vector<int>& nums) {
        unordered_set<int> s(nums.begin(), nums.end());
        int ans = 0;
        for (auto& x : s) {
            if (s.count(x - 1)) continue;
            int cur = x;
            while (s.count(cur + 1)) {
                cur += 1;
            }
            if (cur - x + 1 > ans) ans = cur - x + 1;
        }
        return ans;
    }
};
```

*本题无展示页。*

---

Day 1 完。