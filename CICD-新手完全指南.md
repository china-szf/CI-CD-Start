# CI/CD 从入门到精通（新手实操版）

> 配套练手项目就在本目录，所有命令都可以直接跑通。

---

## 第 0 章 先说人话：CI/CD 到底是什么

你现在的开发方式大概是这样：

```
写代码 → 手动跑一遍看看没报错 → 手动打包 → 手动传到服务器 → 祈祷没事
```

这里有三个致命问题：

1. **会忘**。改急了就忘了跑测试，坏代码直接上线。
2. **不一致**。你本机是 Windows + Node 24，服务器是 Linux + Node 18，本机能跑不代表线上能跑。
3. **不可追溯**。上线出问题了，没人说得清这版是谁、什么时候、用什么代码打出来的。

CI/CD 就是把上面那串手工动作**写成配置文件交给机器执行**。

| 缩写 | 全称 | 一句话解释 |
| --- | --- | --- |
| CI | Continuous Integration 持续集成 | 每次提交代码，机器自动拉代码、装依赖、跑测试。**目标是尽早发现坏代码。** |
| CD | Continuous Delivery 持续交付 | 测试过了自动打包成随时可发布的产物，但**上线要人点一下确认**。 |
| CD | Continuous Deployment 持续部署 | 测试过了**直接自动上线**，全程无人干预。 |

新手记住一个判断标准：**CI 管"代码对不对"，CD 管"代码怎么送出去"**。

---

## 第 1 章 五个核心概念（看不懂后面全白搭）

CI/CD 平台再多，概念都是这五个，名字不同而已：

| 概念 | 通俗解释 | GitHub Actions 里叫 | GitLab CI 里叫 |
| --- | --- | --- | --- |
| **Pipeline 流水线** | 一整套自动化流程 | Workflow | Pipeline |
| **Trigger 触发器** | 什么情况下开始跑 | `on:` | `rules` / `only` |
| **Job 作业** | 一个独立的任务块，有自己的机器 | `jobs:` | `job` |
| **Step 步骤** | Job 里的一条条命令 | `steps:` | `script:` |
| **Runner 执行器** | 真正干活的那台机器 | `runs-on:` | `tags` |

**必须理解的一点**：不同 Job 跑在**不同的干净机器**上，互相看不到对方的文件。
所以 `build` Job 想用 `test` Job 下载的依赖，做不到，必须自己重新装。要传文件只能用 artifact（产物上传/下载）。

---

## 第 2 章 动手：本地先把三个命令跑通

**这一章是新手最容易跳过、也最不该跳过的一章。**

铁律：**CI 只是帮你执行你本地已经能跑通的命令。** 本地跑不通的东西，写进 CI 只会得到一个红叉。

本项目已经准备好了三个标准命令，在 `package.json` 的 `scripts` 里：

```json
{
  "scripts": {
    "start": "node src/server.js",
    "test":  "node --test \"test/**/*.test.js\"",
    "lint":  "node --check src/math.js && node --check src/server.js && ...",
    "build": "node scripts/build.js"
  }
}
```

在本目录依次执行，确认三个都是绿的：

```bash
npm run lint    # 语法检查
npm test        # 跑单元测试，应该看到 pass 5 / fail 0
npm run build   # 生成 dist/ 目录
```

我已经在你机器上实测过，结果是：

```
lint ok
# tests 5
# pass 5
# fail 0
构建完成 -> dist/
```

> **踩坑记录 1（真实发生）**：一开始 `test` 脚本写的是 `node --test test/`，Windows 下会把 `test` 目录本身当成一个测试文件而报 `ERR_TEST_FAILURE`。
> 改成 glob 写法 `node --test "test/**/*.test.js"` 才正常。
>
> **踩坑记录 2（真实发生）**：`build.js` 里 `fs.rmSync(dist)` 在受限环境下被安全策略拦截，构建直接崩。
> 修法是用 `try/catch` 包住清理动作，失败只警告不中断 —— 因为后面的写文件本身就是覆盖。
>
> **这两个坑都是本地跑才发现的。如果直接推到 CI，你看到的只是一个红叉，排查成本高十倍。**

---

## 第 3 章 读懂第一个 CI 配置文件

打开 `.github/workflows/ci.yml`。位置是死规定：必须放在仓库根目录的 `.github/workflows/` 下，文件名随意，后缀必须是 `.yml` 或 `.yaml`。

逐段拆解：

```yaml
name: CI                    # 在 GitHub 页面上显示的名字
```

### 触发条件

```yaml
on:
  push:
    branches: [main]        # 有人推代码到 main 分支 → 跑
  pull_request:
    branches: [main]        # 有人开 PR 想合进 main → 跑
```

常见触发方式，按新手使用频率排序：

| 写法 | 含义 |
| --- | --- |
| `push: branches: [main]` | 推送到指定分支 |
| `pull_request:` | 提 PR 时（**最有价值，能在合并前拦住坏代码**） |
| `workflow_dispatch:` | 在网页上手动点按钮触发 |
| `push: tags: ['v*']` | 打了 `v1.0.0` 这种标签时（发版常用） |
| `schedule: - cron: '0 2 * * *'` | 定时，每天凌晨 2 点 |

### 第一个 Job：测试

```yaml
jobs:
  test:
    runs-on: ubuntu-latest      # 用 GitHub 提供的 Ubuntu 机器
    strategy:
      fail-fast: false          # 一个版本挂了，别的继续跑完
      matrix:
        node: ['20', '22']      # 矩阵：同一套步骤跑两遍，Node 20 一遍、22 一遍
    steps:
      - uses: actions/checkout@v4        # 把仓库代码拉到这台机器上
      - uses: actions/setup-node@v4      # 安装指定版本的 Node
        with:
          node-version: ${{ matrix.node }}
      - run: npm run lint                # 执行你的命令
      - run: npm test
```

三个新手必知的点：

- **`uses` vs `run`**：`uses` 是用别人写好的现成动作（Action），`run` 是执行 shell 命令。
- **`actions/checkout@v4` 是几乎每个 Job 的第一步**。不写它，机器上是空的，什么代码都没有。忘了它是新手第一号错误。
- **`matrix` 矩阵**是白送的好处。写 2 个版本号，就自动帮你验证代码在两个 Node 版本下都能跑。

### 第二个 Job：构建

```yaml
  build:
    needs: test               # 关键！等 test 全部成功才开始
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22' }
      - run: npm run build
      - uses: actions/upload-artifact@v4    # 把产物存起来供下载
        with:
          name: dist-${{ github.sha }}
          path: dist/
          retention-days: 7
```

- **`needs: test`** 建立依赖关系。不写 `needs`，所有 Job 会**同时并行**跑 —— 测试还没结果就开始构建了，毫无意义。
- **`upload-artifact`** 把 `dist/` 打包存到 GitHub 上，可以在网页上下载。这是跨 Job 传文件的唯一正规方式。
- `${{ github.sha }}` 是内置变量，当次提交的 commit id，用它命名产物就能追溯"这个包是哪次提交打的"。

---

## 第 4 章 让它真的跑起来（完整操作步骤）

### 4.1 初始化 Git 仓库

```bash
cd cicd-demo
git init
git add .
git commit -m "chore: 初始化 CI/CD 练手项目"
```

### 4.2 在 GitHub 建一个空仓库

网页操作：右上角 `+` → New repository → 填名字 `cicd-demo` → **不要勾选 Add README / .gitignore**（会冲突）→ Create。

### 4.3 关联并推送

```bash
git remote add origin https://github.com/你的用户名/cicd-demo.git
git branch -M main
git push -u origin main
```

### 4.4 看它跑

推完立刻打开仓库页面 → 顶部 **Actions** 标签页。

你会看到一条记录在转圈。点进去：

- 左侧是 Job 列表：`测试 (Node 20)`、`测试 (Node 22)`、`构建产物`
- 点任意 Job，右侧展开每个 Step 的实时日志
- 全绿 ✅ = 成功；红叉 ❌ = 失败，点开红色的那个 Step 看报错

**首次运行大概 30-60 秒。**

### 4.5 故意搞坏它（强烈建议做这一步）

不亲手看一次失败，你不算学会了 CI。

打开 `src/math.js`，把 `return a + b;` 改成 `return a - b;`，然后：

```bash
git add . && git commit -m "test: 故意搞坏" && git push
```

回 Actions 页面，你会看到红叉，日志里明确写着：

```
✖ add 正常相加
  Expected values to be strictly equal:
  -1 !== 3
```

**这就是 CI 的全部价值** —— 这个 bug 在上线前 40 秒就被机器抓住了，不是上线后由用户帮你发现。

改回来再推一次，恢复绿色。

---

## 第 5 章 CD：从"测试通过"到"真的上线"

看 `.github/workflows/cd.yml`。CD 和 CI 的关键区别在**触发方式**和**安全控制**。

```yaml
on:
  push:
    tags: ['v*']            # 只有打版本标签才部署，不是每次提交都部署
  workflow_dispatch:        # 也允许手动点按钮

permissions:
  contents: read            # 最小权限原则，只给读

concurrency:
  group: deploy-production
  cancel-in-progress: false # 同一时间只允许一个部署在跑，且不中途取消

jobs:
  deploy:
    environment: production # 绑定环境，可以配置"需要人工审批"
```

四个 CD 专属要点：

**1. 别在每次 push 时部署。** 用 tag 触发是最省心的发版方式：

```bash
git tag v1.0.0
git push origin v1.0.0     # 这一下才触发部署
```

**2. `concurrency` 防并发部署。** 两个部署同时往一台服务器写文件，结果是不可预测的半成品。这个配置强制排队。

**3. `environment: production` 开人工审批。** 仓库 Settings → Environments → New environment → 名字填 `production` → 勾选 `Required reviewers` 并填上自己。之后每次部署都会停下来等你在网页上点 Approve —— 这就是**持续交付**（人工卡点）和**持续部署**（全自动）的分界线。

**4. 密钥绝不写进 YAML。**

```yaml
      - run: echo "部署到 $DEPLOY_HOST"
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
          DEPLOY_HOST: ${{ secrets.DEPLOY_HOST }}
```

配置位置：仓库 Settings → Secrets and variables → Actions → New repository secret。

存进去之后**任何人（包括你）都看不到明文**，日志里如果不小心 echo 出来也会被自动打码成 `***`。

`cd.yml` 里的部署步骤目前是打印占位。真实项目替换成对应命令：

| 部署目标 | 替换成 |
| --- | --- |
| 静态网站 | `actions/deploy-pages` 或 `netlify deploy --prod` |
| 自有服务器 | `rsync -avz dist/ user@host:/var/www/` |
| Docker | `docker build -t app:$GITHUB_SHA . && docker push` |
| 云服务 | 各家 CLI，如 `aws s3 sync`、`gcloud run deploy` |

**5. 部署完必须做冒烟测试。** `cd.yml` 最后一步就是它：

```yaml
      - name: 冒烟测试（部署后确认服务活着）
        run: |
          node dist/server.js &
          sleep 2
          curl --fail --silent --show-error http://localhost:3000/health
```

关键是 `curl --fail` —— 加了这个参数，HTTP 状态码非 2xx 时 curl 会返回非零退出码，**整个 Job 就会失败**。不加 `--fail`，服务返回 500 它也当成功，等于白测。

新手最容易犯的错就是"部署脚本执行成功 = 部署成功"。文件传上去了但服务起不来，是最常见的线上事故。

---

## 第 6 章 进阶：让流水线变快、变稳、变省钱

到这里你已经会用了。这一章是从"会用"到"用得好"。

### 6.1 缓存依赖（提速最明显的一招）

每次 CI 都重新 `npm install` 是巨大的浪费。`setup-node` 自带缓存：

```yaml
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'        # 加这一行，依赖安装从 60s 降到 5s
```

> 注意：`cache: 'npm'` 需要仓库里有 `package-lock.json`。本练手项目零依赖所以没有，真实项目一定会有，**并且 lock 文件必须提交进 Git**。

### 6.2 用 `npm ci` 而不是 `npm install`

| 命令 | 行为 |
| --- | --- |
| `npm install` | 可能悄悄升级依赖版本，改写 lock 文件 |
| `npm ci` | 严格按 lock 文件安装，版本 100% 可复现 |

**CI 环境永远用 `npm ci`。** 这是保证"今天能跑、三个月后重跑还能跑"的关键。

### 6.3 只在相关文件改动时才跑

```yaml
on:
  push:
    paths:
      - 'src/**'
      - 'test/**'
      - 'package.json'
    paths-ignore:
      - '**.md'          # 改文档不触发，省时间省额度
```

### 6.4 超时保护

```yaml
  test:
    timeout-minutes: 10    # 卡死的 Job 10 分钟后强制终止
```

不写这个，一个死循环能白烧掉几个小时的免费额度。

### 6.5 分支保护：让 CI 真正有约束力

**CI 绿了不代表没人能推坏代码进 main。** 必须配分支保护：

Settings → Branches → Add branch protection rule
- Branch name pattern: `main`
- ✅ Require a pull request before merging
- ✅ Require status checks to pass before merging → 搜索并勾上你的 `测试 (Node 22)` 等检查项

配完之后，**测试不通过的 PR 在 GitHub 上会直接无法合并**，Merge 按钮是灰的。这一步才让 CI 从"提醒"变成"防线"。

### 6.6 完整的成熟流水线长什么样

```
lint（语法）─┐
             ├─→ build（构建）─→ deploy-staging（预发）─→ [人工审批] ─→ deploy-prod（生产）
test（测试）─┘
            ↑ 这两个并行跑，都过了才继续
```

对应写法：

```yaml
jobs:
  lint:   { ... }
  test:   { ... }
  build:  { needs: [lint, test] }
  deploy: { needs: build, environment: production }
```

---

## 第 7 章 新手 Debug 手册（照着查）

### 常见错误对照表

| 报错 / 现象 | 原因 | 解决 |
| --- | --- | --- |
| `No such file or directory` | 忘了 `actions/checkout` | 每个 Job 第一步加上它 |
| `command not found: npm` | 忘了 `setup-node` | 加 `actions/setup-node@v4` |
| Actions 页面完全没反应 | 文件路径不对 | 必须是 `.github/workflows/xx.yml`，注意 `.github` 前面的点 |
| `Invalid workflow file` | YAML 缩进错了 | YAML **只能用空格，禁止 Tab**；层级差 2 个空格 |
| 本地过、CI 挂 | 系统差异 | 常见是大小写：Linux 区分 `Utils.js` 和 `utils.js`，Windows 不区分 |
| `npm ci` 失败 | 没提交 lock 文件 | `git add package-lock.json` |
| Secret 读出来是空 | 名字拼错 / PR 来自 fork | 检查大小写；fork 的 PR 默认拿不到 secrets（安全设计） |

### 排查顺序

1. Actions 页面点进失败的那一次运行
2. 找到**第一个**红叉的 Job（后面的失败通常是连带的）
3. 展开红色 Step，从日志**底部往上**读，真正的错误信息在最后
4. 把报错命令**在本地一模一样地跑一遍**，本地能复现就在本地修
5. YAML 语法怀疑有问题时，用 VS Code 装 `YAML` 插件，会实时标红

### 别在 CI 上调试

改一行 push 一次、等一分钟看结果 —— 这是最慢的调试方式。
本地能复现就本地修。实在只有 CI 环境才出的问题，用 `tmate` 之类的 Action 开一个远程 shell 进去看。

---

## 第 8 章 平台横向对比：该选哪个

| 平台 | 配置文件位置 | 免费额度 | 适合 |
| --- | --- | --- | --- |
| **GitHub Actions** | `.github/workflows/*.yml` | 公开仓库无限，私有 2000 分钟/月 | **新手首选**，生态最全 |
| **GitLab CI** | 根目录 `.gitlab-ci.yml` | 400 分钟/月 | 已经用 GitLab 的团队 |
| **Jenkins** | `Jenkinsfile` | 自建，只花服务器钱 | 大企业、复杂定制、内网 |
| **腾讯云 CODING / CNB** | 平台内配置 | 有免费额度 | 国内项目，网络快、无需梯子 |

概念完全通用，**学会一个，其余的只是查语法**。

国内一个实际考虑：GitHub Actions 的机器在海外，拉国内的镜像源或部署到国内服务器可能慢。真实生产项目在国内的话，国内平台体验更顺。

---

## 附：本项目文件清单

```
cicd-demo/
├── .github/workflows/
│   ├── ci.yml              # 持续集成：push/PR 触发，lint + 测试矩阵 + 构建
│   └── cd.yml              # 持续部署：tag 触发，带审批和并发控制
├── src/
│   ├── math.js             # 被测代码（add / divide）
│   └── server.js           # 极简 HTTP 服务，带 /health 健康检查
├── test/
│   ├── math.test.js        # 4 个单元测试
│   └── server.test.js      # 1 个接口测试（真起服务、真发请求）
├── scripts/build.js        # 构建脚本，产出 dist/ + build-info.json
├── package.json            # start / lint / test / build 四个标准命令
└── .gitignore              # 排除 node_modules、dist、.env
```

零外部依赖，不用 `npm install`，克隆下来直接能跑。

想看服务长什么样：

```bash
npm start
# 另开一个终端
curl http://localhost:3000/health
# {"status":"ok","uptime":1.23}
```

`/health` 这个接口不是装饰。真实 CD 流程里，部署完之后要**自动请求健康检查确认服务活着**，不通就自动回滚 —— 这叫冒烟测试（smoke test）。

---

## 学习路径检查清单

入门：
- [ ] 能说清 CI 和 CD 各管什么
- [ ] 本地跑通 `npm run lint` / `npm test` / `npm run build`
- [ ] 推到 GitHub，在 Actions 看到全绿
- [ ] **故意写个 bug，亲眼看到红叉和报错日志**

熟练：
- [ ] 会用 `needs` 控制 Job 顺序
- [ ] 会用 `matrix` 跑多版本
- [ ] 会上传 / 下载 artifact
- [ ] 配好分支保护，让测试失败的 PR 无法合并
- [ ] 会用 Secrets 存密钥

精通：
- [ ] 配好依赖缓存，CI 时间砍半
- [ ] 用 `paths` 过滤，只在相关改动时触发
- [ ] 搭出 预发 → 审批 → 生产 的完整链路
- [ ] 加上超时、并发控制、失败通知
- [ ] 能独立排查"本地过、CI 挂"这类环境差异问题
