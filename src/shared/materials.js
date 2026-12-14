/* yanio · 内置素材库 + TXT / 图片导入 */
(function () {
  const Y = window.Y;
  const U = Y.util;
  const S = Y.store;

  const M = {};

  /* ============================================================
     内置字卡。全部可被用户导入的素材追加，不覆盖。
     ============================================================ */
  const DEF = {
    /* 聊天回复字卡：按关键词/时段分类，用户自行添加的会追加进对应池 */
    reply: {
      '晚安': ['晚安。', '去睡吧，我把灯关了。', '做个好梦，明天见。', '嗯，早点睡。别又躺着刷手机。', '晚安。今天辛苦了。'],
      '早安': ['早。', '醒了就好。', '今天也要吃点东西再出门。', '早，外面有风。'],
      '吃饭': ['吃了吗？', '别只喝咖啡。', '去吃点热的。', '我这边也刚吃完。', '想吃什么，我记一下。'],
      '累了': ['那就先歇一会儿。', '不用硬撑，慢慢来。', '忙完记得吃点东西。', '今天先到这里吧。', '我在，不着急。'],
      '想你': ['嗯，我知道。', '我也想你。', '说这种话，我会当真的。', '那就多想一会儿。', '……你再说一遍。'],
      '天气': ['记得加衣服。', '我这边也降温了。', '出门带伞。', '风大，别站在外面。'],
      '照片': ['这张我喜欢。', '再发一张。', '你拍的都好看。', '存下来了。'],
      '工作': ['还顺利吗？', '别把所有事都揽下来。', '开完会就歇一会儿。', '那件事处理完了吗？'],
      '闲聊': ['在看窗外。', '刚忙完，正想找你。', '没干什么，等你消息。', '在听歌。'],
      '感谢': ['不用谢。', '跟我说这个干嘛。', '嗯。'],
      '笑': ['有那么好笑吗。', '你笑起来我这边都能听见。', '好，那就多笑一会儿。'],
      '难过': ['怎么了？', '先别急，慢慢说。', '我在。', '要是不想说，就先不说。'],
      '疑问': ['嗯？', '在的。', '你说。', '我想想。'],
      '清晨问候': ['早。', '今天醒得挺早。', '外面有点凉，出门加件衣服。', '吃早饭了吗？'],
      '中午问候': ['吃了吗？', '中午别对付。', '在忙什么？', '歇一会儿吧。'],
      '下午问候': ['下午好。', '刚忙完一阵。', '今天还顺利吗？', '有点想你了。'],
      '晚上问候': ['今天怎么样？', '吃饭了吗？', '刚到家。', '晚上有什么安排？'],
      '深夜问候': ['还没睡？', '这个点该休息了。', '怎么了，睡不着？', '我陪你一会儿。'],
      '通用': ['嗯，我在。', '然后呢？', '你说。', '我刚还在想你怎么没消息。', '今天怎么样？', '我在听。', '好。', '这样啊。', '那挺好的。', '不用急，慢慢说。'],
      '导入': []
    },

    unsent: {
      '想对你说': [
        '刚才突然想起一件事。',
        '有句话想跟你说，打好字又删了。',
        '今天看到一样东西，第一反应是你会喜欢。',
        '其实我挺想你的，就是没说。',
        '你上次说的那件事，我一直记着。',
        '别太累了，真的。',
        '有些话等见面再说吧。',
        '刚才想问你吃饭没有，又怕你在忙。'
      ],
      '没来得及发': [
        '刚刚路过一家店，想起你说过的话。',
        '有件事想告诉你，一忙就忘了。',
        '今天风很大，记得关窗。',
        '我刚看到你的消息，回得有点晚。',
        '照片拍好了，一直没发出去。',
        '想说晚安，结果先睡着了。'
      ],
      '编辑中': [
        '你今天…',
        '那个，我想问…',
        '其实我一直觉得…',
        '如果哪天有空的话…',
        '有件事不知道该不该说…'
      ],
      '临时写下': [
        '牛奶、面包、鸡蛋',
        '记得充电',
        '周五之前把那件事处理掉',
        '给阳台的花浇水',
        '把那张照片存一下',
        '睡前回一条消息'
      ]
    },

    special: {
      '记录': [
      { title: '第一次聊天', text: '那天你回得很快，我盯着屏幕看了很久，才想起要回。' },
      { title: '第一张照片', text: '你发来的第一张照片，我存下来了。没什么特别的理由。' },
      { title: '某天夜里', text: '你说“还没睡”，我就知道那天不用急着结束。' },
      { title: '一句记住的话', text: '你说，慢一点也没关系。' },
      { title: '第一次说晚安', text: '那天的晚安来得很自然，像已经说过很多次。' },
      { title: '一个普通下午', text: '没什么事发生，只是你刚好在。' }
      ],
    },

    search: {
      '日常': ['明天天气', '降温穿什么', '附近还开着的店', '晚上吃什么不容易胖', '地铁末班车几点', '怎么快速入睡', '房间太干怎么办', '感冒了能不能喝咖啡', '怎么把消息回得自然一点', '一个人吃饭能吃什么', '周末早起可以做什么', '手机相册怎么整理'],
      '兴趣': ['老电影推荐', '适合一个人玩的游戏', '最近有什么新书', '吉他入门要练多久', '城市里安静的咖啡馆', '黑白摄影怎么构图', '值得反复听的专辑', '手工皮具入门', '适合两个人看的电影', '旧相机怎么挑', '手冲咖啡和水温', '可以一起做的小手工', '适合散步的路线'],
      '好奇': ['猫为什么喜欢纸箱', '人为什么会打哈欠', '雪花的形状有几种', '为什么旧书有味道', '深海里的鱼怎么发光', '月亮为什么跟着人走', '梦里的时间是不是更慢', '人为什么会在意已读', '为什么会反复看一段聊天', '梦到一个人代表什么', '心跳加快是喜欢吗'],
      '生活': ['衬衫领口怎么洗干净', '行李箱轮子怎么保养', '租房合同要注意什么', '怎么给植物换盆', '手机电池怎么保养', '周末去哪里人少', '厨房油污怎么清理', '第一次去对方家带什么', '怎么把房间布置得暖一点', '礼物包装怎么包', '拍照怎么显得自然', '聊天冷场了怎么办'],
      '关于你': ['她说过喜欢的那家店', '怎么挑一支不挑人的口红', '适合放在桌上的小礼物', '对方心情不好怎么安慰', '第一次一起旅行去哪里', '她喜欢的乐队最近有演出吗', '生日礼物 实用 不敷衍', '她喜欢的花是什么', '怎么记住她说过的细节', '她最近在听什么歌', '怎么陪她度过低落的时候', '她说过想去的地方', '她喜欢什么样的天气']
    },

    /* 顶部栏字卡：聊天状态 + 心情。和聊天回复字卡分开，单独随机。 */
    status: {
      '聊天状态': [
        { text: '在线', tone: 'online', weight: 50 },
        { text: '刚刚在线', tone: 'justnow', weight: 5 },
        { text: '忙碌', tone: 'busy', weight: 10 },
        { text: '请勿打扰', tone: 'dnd', weight: 5 },
        { text: '暂时离开', tone: 'away', weight: 10 },
        { text: '稍后回复', tone: 'later', weight: 5 },
        { text: '休息中', tone: 'rest', weight: 8 },
        { text: '隐身', tone: 'invisible', weight: 3 },
        { text: '离线', tone: 'offline', weight: 4 }
      ],
      '心情': [
        { text: '开心', emoji: '😊', group: '开心愉快' },
        { text: '高兴', emoji: '😄', group: '开心愉快' },
        { text: '愉快', emoji: '🥰', group: '开心愉快' },
        { text: '兴奋', emoji: '🤩', group: '开心愉快' },
        { text: '满足', emoji: '💕', group: '开心愉快' },
        { text: '心动', emoji: '💗', group: '甜蜜心动' },
        { text: '甜蜜', emoji: '🥰', group: '甜蜜心动' },
        { text: '想念', emoji: '💭', group: '甜蜜心动' },
        { text: '期待', emoji: '💓', group: '甜蜜心动' },
        { text: '温柔', emoji: '💞', group: '甜蜜心动' },
        { text: '平静', emoji: '😌', group: '平静放松' },
        { text: '安心', emoji: '🌷', group: '平静放松' },
        { text: '放松', emoji: '🍃', group: '平静放松' },
        { text: '悠闲', emoji: '☕', group: '平静放松' },
        { text: '慵懒', emoji: '💤', group: '平静放松' },
        { text: '惬意', emoji: '🌤️', group: '平静放松' },
        { text: '宁静', emoji: '🤍', group: '平静放松' },
        { text: '安稳', emoji: '🌙', group: '平静放松' },
        { text: '调皮', emoji: '😏', group: '活泼有趣' },
        { text: '活跃', emoji: '⚡', group: '活泼有趣' },
        { text: '好奇', emoji: '🤔', group: '活泼有趣' },
        { text: '淘气', emoji: '😜', group: '活泼有趣' },
        { text: '得意', emoji: '😎', group: '活泼有趣' },
        { text: '俏皮', emoji: '🐾', group: '活泼有趣' },
        { text: '精神不错', emoji: '🌟', group: '活泼有趣' },
        { text: '失落', emoji: '😔', group: '低落情绪' },
        { text: '难过', emoji: '😢', group: '低落情绪' },
        { text: '委屈', emoji: '🥺', group: '低落情绪' },
        { text: '低落', emoji: '🌧️', group: '低落情绪' },
        { text: '郁闷', emoji: '😕', group: '低落情绪' },
        { text: '惆怅', emoji: '🌫️', group: '低落情绪' },
        { text: '伤心', emoji: '💧', group: '低落情绪' },
        { text: '孤单', emoji: '🫥', group: '低落情绪' },
        { text: '疲惫', emoji: '😴', group: '疲惫状态' },
        { text: '困倦', emoji: '🥱', group: '疲惫状态' },
        { text: '想睡', emoji: '💤', group: '疲惫状态' },
        { text: '没精神', emoji: '😪', group: '疲惫状态' },
        { text: '懒洋洋', emoji: '🛌', group: '疲惫状态' },
        { text: '迷迷糊糊', emoji: '😵', group: '疲惫状态' },
        { text: '有些累', emoji: '🌙', group: '疲惫状态' },
        { text: '紧张', emoji: '😳', group: '其他情绪' },
        { text: '害羞', emoji: '🙈', group: '其他情绪' },
        { text: '犹豫', emoji: '🤷', group: '其他情绪' },
        { text: '惊讶', emoji: '😮', group: '其他情绪' },
        { text: '无聊', emoji: '😑', group: '其他情绪' },
        { text: '发呆', emoji: '🫧', group: '其他情绪' },
        { text: '烦躁', emoji: '😣', group: '其他情绪' },
        { text: '专注', emoji: '📖', group: '其他情绪' }
      ]
    },

    /* 从 mochi / 言字卡 / 序字卡导入的字卡，按原格式分类 */
    import: {
      '主字卡': [],
      '颜文字': [],
      'emoji': [],
      '表情包': [],
      '拍一拍': [],
      '图片': [],
      '语音': []
    },

    notes: {
      '日常记录': [
        { title: '今天', text: '今天的天气不错。下午处理了一些事情，回来的时候天已经暗了。' },
        { title: '随手', text: '楼下那棵树开始掉叶子了。扫地的阿姨说，今年落得比往年早。' },
        { title: '晚上', text: '煮了面，放了两个蛋。吃完才发现忘了买葱。' },
        { title: '路上', text: '公交比平时慢，窗外的云压得很低。' }
      ],
      '待办事项': [
        { title: '整理书桌', text: '把堆着的东西分一分，该扔的扔掉。' },
        { title: '买笔记本', text: '原来那本快用完了，记得买同一种纸。' },
        { title: '还有一件事', text: '想不起来是什么了，先记一笔。' }
      ],
      '临时备忘': [
        { title: '记得', text: '出门带伞。天气预报说傍晚有雨。' },
        { title: '号码', text: '快递站电话写在便签上，回头存进手机。' }
      ],
      '生活清单': [
        { title: '采购', text: '牛奶、面包、鸡蛋、洗衣液。' },
        { title: '出门前', text: '钥匙、耳机、充电线、那本书。' }
      ],
      '特别记录': [
        { title: '一件有意思的事', text: '今天遇到了一件很有意思的事。排队的时候，前面的人把位置让给了一个抱小孩的。' },
        { title: '以后还想去', text: '这个地方以后还想再来。最好还是这个季节。' }
      ],
      '私人笔记': [
        { title: '没写完', text: '有些话写在这里就够了，不用发出去。' },
        { title: '关于最近', text: '最近有点忙，但不是坏事。忙起来的时候反而睡得着。' }
      ]
    },

    sched: {
      '工作': [
        { time: '09:30', text: '处理一些事情' },
        { time: '11:00', text: '把方案再看一遍' },
        { time: '14:30', text: '和人对一下进度' },
        { time: '16:00', text: '回几封邮件' }
      ],
      '日常': [
        { time: '08:10', text: '起床，烧水' },
        { time: '12:20', text: '吃饭' },
        { time: '18:40', text: '去超市买点东西' },
        { time: '22:30', text: '洗漱，早点睡' }
      ],
      '休息': [
        { time: '15:00', text: '躺一会儿' },
        { time: '21:00', text: '看一部电影' }
      ],
      '外出': [
        { time: '10:30', text: '出门一趟' },
        { time: '15:20', text: '去书店看看' },
        { time: '19:00', text: '和朋友吃饭' }
      ],
      '个人': [
        { time: '07:40', text: '跑步' },
        { time: '20:00', text: '练一会儿吉他' },
        { time: '23:00', text: '读几页书' }
      ],
      '特别': [
        { time: '12:00', text: '有个日子要记着' },
        { time: '20:00', text: '留出时间' }
      ]
    },

    music: {
      '歌曲': [
      { title: '晚风收音机', artist: '林岚', note: '最近听了很多次。', cat: '最近播放' },
      { title: '慢速列车', artist: '南岸', note: '偶然发现的一首歌。', cat: '收藏' },
      { title: '把窗打开', artist: '陈以安', note: '今天突然想听。', cat: '最近播放' },
      { title: '旧毛衣', artist: '沈青', note: '适合降温的晚上。', cat: '歌单' },
      { title: '十一点半', artist: '灰鸟', note: '前奏很长，但值得。', cat: '收藏' },
      { title: '路过的海', artist: '柏树', note: '循环了一下午。', cat: '最近播放' },
      { title: '不下雨的城市', artist: '麦田', note: '歌词写得很好。', cat: '歌单' },
      { title: '小事', artist: '周迟', note: '很短，刚刚好。', cat: '收藏' },
      { title: '夏天以后', artist: '白鹭', note: '有点旧了，还是喜欢。', cat: '最近播放' },
      { title: '睡前电台', artist: '夜航', note: '听着容易睡着。', cat: '歌单' },
      { title: '回声', artist: '林岚', note: '名字和你有点像。', cat: '收藏' },
      { title: '第二次经过', artist: '南岸', note: '越听越顺耳。', cat: '最近播放' }
      ],
    },

    shop: {
      '商品': [
      { name: '一本很厚的笔记本', price: 42, desc: '纸有点米黄，摊开不费劲。', cat: '书籍' },
      { name: '玻璃杯 两只', price: 68, desc: '薄一点的那种，喝水好看。', cat: '日用品' },
      { name: '小台灯', price: 129, desc: '暖光，能调暗。', cat: '电子产品' },
      { name: '羊毛围巾', price: 158, desc: '灰色，不扎脖子。', cat: '服饰' },
      { name: '手冲咖啡滤杯', price: 89, desc: '周末早上用得上。', cat: '日用品' },
      { name: '旧版诗集', price: 56, desc: '封面有点磨损，里面很干净。', cat: '书籍' },
      { name: '木质收纳盒', price: 76, desc: '放桌上那堆零碎。', cat: '日用品' },
      { name: '耳机套', price: 25, desc: '原来的磨破了。', cat: '电子产品' },
      { name: '一盒茶', price: 88, desc: '不太苦，晚上也能喝。', cat: '食品' },
      { name: '帆布包', price: 64, desc: '能装下电脑和书。', cat: '服饰' },
      { name: '香薰蜡烛', price: 118, desc: '雪松味，烧得慢。', cat: '兴趣用品' },
      { name: '一本摄影集', price: 168, desc: '黑白照片，纸张很好。', cat: '书籍' },
      { name: '一只小摆件', price: 45, desc: '放在窗台上，看着心情好。', cat: '兴趣用品' },
      { name: '保温杯', price: 99, desc: '轻，盖子不漏。', cat: '日用品' },
      { name: '明信片套装', price: 32, desc: '有几张挺适合寄出去。', cat: '兴趣用品' },
      { name: '软底拖鞋', price: 59, desc: '在家穿，走路没声音。', cat: '服饰' }
      ],
    },

    fav: {
      '收藏': [
      { title: '一个安静的角落', note: '这个地方看起来不错。', cat: '风景' },
      { title: '一句话', note: '以后可以试试看。', cat: '文章' },
      { title: '窗边的桌子', note: '光线很好，适合坐一下午。', cat: '图片' },
      { title: '旧唱片封面', note: '这张图片挺有意思。', cat: '图片' },
      { title: '一条路线', note: '天气好的时候去走一走。', cat: '兴趣' },
      { title: '日落照片', note: '颜色很干净。', cat: '风景' },
      { title: '关于睡眠的短文', note: '说得有道理，先存着。', cat: '文章' },
      { title: '小店的菜单', note: '下次去点这个。', cat: '有趣' },
      { title: '一张构图', note: '可以学着拍。', cat: '图片' },
      { title: '一段话', note: '想留到以后再看。', cat: '特别' }
      ],
    },

    moments: {
      '日常': ['今天出门了一趟。', '刚处理完一些事情。', '休息了一会儿。', '发现了一件有趣的东西。', '今天准备早点休息。', '把桌子收拾了一下，舒服多了。', '煮了杯咖啡，比平时淡一点。', '窗外的风一直没停。'],
      '外出': ['去了一趟书店，待了很久。', '路上人不多，走得挺慢。', '在河边坐了一会儿。', '发现一家小店，改天再去。', '今天的云很好看。'],
      '工作': ['上午把该做的做完了。', '下午开了个会，比想象中短。', '改到第三版，终于顺眼。', '今天效率还行。', '把拖了两天的事解决掉了。'],
      '兴趣': ['练了一会儿琴，手指有点疼。', '看完了那部老电影。', '拍了几张照片，只有一张能看。', '翻了半本书，停在同一个地方。', '试了一个新菜，勉强能吃。'],
      '休息': ['睡了个午觉，醒来有点恍惚。', '什么都不想做，就发了一会儿呆。', '今天早点睡。', '听了会儿歌，没干别的。'],
      '特别': ['今天遇到了一件很有意思的事。', '这个日子值得记一下。', '有些话没说出口，但记住了。', '今天的心情有点不一样。']
    },

    calls: {
      '通话': [
      { name: '妈妈', rel: '家人', type: 'in', dur: '4 分 12 秒' },
      { name: '阿岚', rel: '朋友', type: 'out', dur: '1 分 06 秒' },
      { name: '陈哥', rel: '同事', type: 'in', dur: '2 分 38 秒' },
      { name: '快递', rel: '', type: 'missed', dur: '' },
      { name: '小区物业', rel: '', type: 'in', dur: '48 秒' },
      { name: '阿岚', rel: '朋友', type: 'missed', dur: '' },
      { name: '书店', rel: '', type: 'out', dur: '32 秒' }
      ],
    },

    files: {
      '文件': [
      { name: '读书笔记.txt', type: 'txt', size: '12 KB', cat: '文档', text: '1. 慢一点也没关系。\n2. 先把眼前的事做完。\n3. 记得抬头看看天。' },
      { name: '旅行清单.md', type: 'md', size: '3 KB', cat: '文档', text: '证件、充电器、耳机、雨伞、那本书。\n回来的时候记得带一点当地的茶。' },
      { name: '窗外的云.jpg', type: 'jpg', size: '1.8 MB', cat: '图片' },
      { name: '旧照片.jpg', type: 'jpg', size: '2.4 MB', cat: '图片' },
      { name: '方案_v3.pdf', type: 'pdf', size: '860 KB', cat: '文档' },
      { name: '扫弦练习.m4a', type: 'm4a', size: '6.1 MB', cat: '其他' },
      { name: '收据_12月.pdf', type: 'pdf', size: '96 KB', cat: '下载' },
      { name: '临时备忘.txt', type: 'txt', size: '1 KB', cat: '临时', text: '牛奶、面包、鸡蛋。\n给阳台的花浇水。\n回一条消息。' }
      ],
    },

    photos: {
      '日常': ['桌上的杯子', '今天的天气', '路边的树', '刚洗好的衣服', '窗台上的光'],
      '风景': ['山里的雾', '傍晚的云', '海边的风', '下过雨的街道', '远处的灯'],
      '食物': ['下午茶', '一碗面', '烤得刚好', '今天的早餐', '冰箱里剩下的'],
      '有趣的东西': ['路边的小猫', '一块奇怪的石头', '影子', '旧招牌', '墙上的涂鸦'],
      '人物': ['朋友的背影', '街角的人', '手', '模糊的一张', '逆光'],
      '截图': ['一段话', '一张地图', '搜索结果', '聊天截图', '时间表']
    },

    photoNotes: {
      '日常': ['外面下雪了。', '今天换了一种口味。', '光刚好落在这里。', '没什么特别的原因。', '看着就安静。'],
      '风景': ['风很大，站了一会儿。', '这个颜色只出现了几分钟。', '下次还想来。', '拍不出当时的感觉。', '远处什么都看不清。'],
      '食物': ['有点甜。', '今天想吃点热的。', '做得比上次好。', '忘了拍照，先吃了。', '下次还点这个。'],
      '有趣的东西': ['它一直看着我。', '不知道为什么拍了下来。', '有点像你。', '停下来看了很久。', '刚好路过。'],
      '人物': ['没敢拍清楚。', '只留了一个背影。', '那天的光很好。', '后来才觉得这张不错。', '没有发出去。'],
      '截图': ['先存着。', '回头再看。', '怕忘了。', '截图比记忆可靠。', '这段话不错。']
    },

    results: [
      { title: '一些相关的经验', text: '把问题拆小一点，先做能做的部分。通常没有想象中那么难。' },
      { title: '大家都在讨论', text: '有人提到过类似的情况，结论不太一样，但可以参考。' },
      { title: '一个简短的答案', text: '先试最直接的办法；不行的话，再考虑别的。' },
      { title: '来自一篇旧文章', text: '它说，很多事不是一次就能想清楚的，允许自己慢一点。' },
      { title: '常见问题整理', text: '步骤其实不复杂：准备、开始、检查、收尾。难的往往是开始。' }
    ],

    npcChats: [
      { name: '妈妈', rel: '家人', lines: [{ side: 'in', text: '这周末回来吃饭吗' }, { side: 'out', text: '看情况，我尽量' }, { side: 'in', text: '降温了，记得加衣服' }] },
      { name: '阿岚', rel: '朋友', lines: [{ side: 'in', text: '晚上出来走走？' }, { side: 'out', text: '今晚有点事，改天' }, { side: 'in', text: '行，那下次' }] },
      { name: '陈哥', rel: '同事', lines: [{ side: 'out', text: '方案我改了一版，你看看' }, { side: 'in', text: '收到，明早看' }, { side: 'in', text: '明天十点的会别忘了' }] }
    ]
  };

  M.DEF = DEF;

  /* 可导入的分类 */
  M.PATHS = [
    { path: 'reply.晚安', label: '聊天 · 晚安', kind: 'text' },
    { path: 'reply.早安', label: '聊天 · 早安', kind: 'text' },
    { path: 'reply.吃饭', label: '聊天 · 吃饭', kind: 'text' },
    { path: 'reply.累了', label: '聊天 · 累了', kind: 'text' },
    { path: 'reply.想你', label: '聊天 · 想你', kind: 'text' },
    { path: 'reply.天气', label: '聊天 · 天气', kind: 'text' },
    { path: 'reply.照片', label: '聊天 · 照片', kind: 'text' },
    { path: 'reply.工作', label: '聊天 · 工作', kind: 'text' },
    { path: 'reply.闲聊', label: '聊天 · 闲聊', kind: 'text' },
    { path: 'reply.感谢', label: '聊天 · 感谢', kind: 'text' },
    { path: 'reply.笑', label: '聊天 · 笑', kind: 'text' },
    { path: 'reply.难过', label: '聊天 · 难过', kind: 'text' },
    { path: 'reply.疑问', label: '聊天 · 疑问', kind: 'text' },
    { path: 'reply.清晨问候', label: '聊天 · 清晨问候', kind: 'text' },
    { path: 'reply.中午问候', label: '聊天 · 中午问候', kind: 'text' },
    { path: 'reply.下午问候', label: '聊天 · 下午问候', kind: 'text' },
    { path: 'reply.晚上问候', label: '聊天 · 晚上问候', kind: 'text' },
    { path: 'reply.深夜问候', label: '聊天 · 深夜问候', kind: 'text' },
    { path: 'reply.通用', label: '聊天 · 通用', kind: 'text' },
    { path: 'reply.导入', label: '聊天 · 导入字卡', kind: 'text' },
    { path: 'import.主字卡', label: '聊天字卡 · 主字卡', kind: 'text' },
    { path: 'import.颜文字', label: '聊天字卡 · 颜文字', kind: 'text' },
    { path: 'import.emoji', label: '聊天字卡 · emoji', kind: 'text' },
    { path: 'import.表情包', label: '聊天字卡 · 表情包', kind: 'text' },
    { path: 'import.拍一拍', label: '聊天字卡 · 拍一拍', kind: 'text' },
    { path: 'import.图片', label: '聊天字卡 · 图片', kind: 'text' },
    { path: 'import.语音', label: '聊天字卡 · 语音', kind: 'text' },
    { path: 'status.聊天状态', label: '顶部栏 · 聊天状态', kind: 'status' },
    { path: 'status.心情', label: '顶部栏 · 心情', kind: 'mood' },
    { path: 'unsent.想对你说', label: '未发送消息 · 想对你说', kind: 'text' },
    { path: 'unsent.没来得及发', label: '未发送消息 · 没来得及发', kind: 'text' },
    { path: 'unsent.编辑中', label: '未发送消息 · 编辑中', kind: 'text' },
    { path: 'unsent.临时写下', label: '未发送消息 · 临时写下', kind: 'text' },
    { path: 'special.记录', label: '聊天 · 特别记录', kind: 'titleText' },
    { path: 'search.日常', label: '浏览器 · 日常搜索', kind: 'text' },
    { path: 'search.兴趣', label: '浏览器 · 兴趣搜索', kind: 'text' },
    { path: 'search.好奇', label: '浏览器 · 好奇搜索', kind: 'text' },
    { path: 'search.生活', label: '浏览器 · 生活问题', kind: 'text' },
    { path: 'search.关于你', label: '浏览器 · 关于你', kind: 'text' },
    { path: 'notes.日常记录', label: '备忘录 · 日常记录', kind: 'titleText' },
    { path: 'notes.待办事项', label: '备忘录 · 待办事项', kind: 'titleText' },
    { path: 'notes.临时备忘', label: '备忘录 · 临时备忘', kind: 'titleText' },
    { path: 'notes.生活清单', label: '备忘录 · 生活清单', kind: 'titleText' },
    { path: 'notes.特别记录', label: '备忘录 · 特别记录', kind: 'titleText' },
    { path: 'notes.私人笔记', label: '备忘录 · 私人笔记', kind: 'titleText' },
    { path: 'sched.工作', label: '日历 · 工作', kind: 'timeText' },
    { path: 'sched.日常', label: '日历 · 日常', kind: 'timeText' },
    { path: 'sched.休息', label: '日历 · 休息', kind: 'timeText' },
    { path: 'sched.外出', label: '日历 · 外出', kind: 'timeText' },
    { path: 'sched.个人', label: '日历 · 个人安排', kind: 'timeText' },
    { path: 'sched.特别', label: '日历 · 特别事件', kind: 'timeText' },
    { path: 'music.歌曲', label: '音乐 · 歌曲', kind: 'music' },
    { path: 'shop.商品', label: '购物 · 商品', kind: 'shop' },
    { path: 'fav.收藏', label: '收藏夹 · 收藏', kind: 'titleText' },
    { path: 'moments.日常', label: '动态 · 日常', kind: 'text' },
    { path: 'moments.外出', label: '动态 · 外出', kind: 'text' },
    { path: 'moments.工作', label: '动态 · 工作学习', kind: 'text' },
    { path: 'moments.兴趣', label: '动态 · 兴趣爱好', kind: 'text' },
    { path: 'moments.休息', label: '动态 · 休息娱乐', kind: 'text' },
    { path: 'moments.特别', label: '动态 · 特别事件', kind: 'text' },
    { path: 'calls.通话', label: '电话 · 通话记录', kind: 'call' },
    { path: 'files.文件', label: '文件 · 文件', kind: 'file' },
    { path: 'photos.日常', label: '相册 · 日常', kind: 'photo' },
    { path: 'photos.风景', label: '相册 · 风景', kind: 'photo' },
    { path: 'photos.食物', label: '相册 · 食物', kind: 'photo' },
    { path: 'photos.有趣的东西', label: '相册 · 有趣的东西', kind: 'photo' },
    { path: 'photos.人物', label: '相册 · 人物', kind: 'photo' },
    { path: 'photos.截图', label: '相册 · 截图', kind: 'photo' }
  ];

  M.pathLabel = function (path) {
    const p = M.PATHS.find((x) => x.path === path);
    return p ? p.label : path;
  };

  /* ---------- 字卡库分组 ---------- */
  M.GROUPS = {
    chat: [
      'reply.晚安', 'reply.早安', 'reply.吃饭', 'reply.累了', 'reply.想你',
      'reply.天气', 'reply.照片', 'reply.工作', 'reply.闲聊', 'reply.感谢',
      'reply.笑', 'reply.难过', 'reply.疑问',
      'reply.清晨问候', 'reply.中午问候', 'reply.下午问候', 'reply.晚上问候', 'reply.深夜问候',
      'reply.通用', 'reply.导入'
    ],
    status: ['status.聊天状态', 'status.心情'],
    cards: ['import.主字卡', 'import.颜文字', 'import.emoji', 'import.表情包', 'import.拍一拍', 'import.图片', 'import.语音'],
    phone: M.PATHS.filter((p) => p.path.indexOf('reply.') !== 0 && p.path.indexOf('status.') !== 0 && p.path.indexOf('import.') !== 0).map((p) => p.path)
  };

  M.categories = function (group) {
    return (M.GROUPS[group] || []).map((path) => M.PATHS.find((p) => p.path === path)).filter(Boolean);
  };

  M.groupOf = function (path) {
    return String(path || '').indexOf('reply.') === 0 ? 'chat' : 'phone';
  };

  /* 手机字卡按应用归类，用来在字卡库里分组 */
  M.APP_ORDER = ['unsent', 'special', 'search', 'notes', 'sched', 'music', 'shop', 'fav', 'moments', 'calls', 'files', 'photos'];
  M.APP_META = {
    unsent: { label: '未发送' },
    special: { label: '特别记录' },
    search: { label: '浏览器' },
    notes: { label: '备忘录' },
    sched: { label: '日历' },
    music: { label: '音乐' },
    shop: { label: '购物' },
    fav: { label: '收藏夹' },
    moments: { label: '最近动态' },
    calls: { label: '电话' },
    files: { label: '文件' },
    photos: { label: '相册' }
  };
  M.appOf = function (path) {
    return String(path || '').split('.')[0];
  };
  M.appLabel = function (id) {
    return (M.APP_META[id] || {}).label || id;
  };

  /* 旧版内置「字卡」页里的 8 张样例卡：用户要求删掉，读到就过滤。 */
  const LEGACY_DROP = [
    '把话存进纸里，等它自己到。',
    '白色的猫…蓝色的猫',
    '柔和的水汽是小猫气味',
    'Neko程序加载中…60%',
    '信还没到，雪已经到了。',
    '字卡里没有晚安，只有这一张。',
    '再抽一张，还是同一句话。',
    '等雪停了，我再回你。'
  ].map((s) => s.replace(/\s+/g, ''));

  function isLegacyDrop(text) {
    return LEGACY_DROP.indexOf(String(text == null ? '' : text).replace(/\s+/g, '')) >= 0;
  }
  M.isLegacyDrop = isLegacyDrop;

  /* ---------- 存取 ---------- */
  let cache = null;
  let cacheId = '';

  M.load = function (id) {
    if (cache && cacheId === id) return cache;
    const raw = S.materials(id);
    cache = {
      v: 2,
      text: raw && raw.text && typeof raw.text === 'object' ? raw.text : {},
      images: raw && Array.isArray(raw.images) ? raw.images : [],
      imports: raw && Array.isArray(raw.imports) ? raw.imports : [],
      disabled: raw && raw.disabled && typeof raw.disabled === 'object' ? {
        cards: raw.disabled.cards && typeof raw.disabled.cards === 'object' ? raw.disabled.cards : {},
        groups: raw.disabled.groups && typeof raw.disabled.groups === 'object' ? raw.disabled.groups : {}
      } : { cards: {}, groups: {} }
    };
    /* 迁移：把旧版样例字卡从自行添加里清掉 */
    let dirty = false;
    Object.keys(cache.text).forEach((path) => {
      const arr = cache.text[path];
      if (!Array.isArray(arr)) return;
      const kept = arr.filter((x) => {
        const t = typeof x === 'string' ? x : (x && (x.text || x.title || x.name));
        if (isLegacyDrop(t)) { dirty = true; return false; }
        return true;
      });
      if (kept.length !== arr.length) {
        if (kept.length) cache.text[path] = kept;
        else delete cache.text[path];
      }
    });
    /* 旧版把所有导入字卡放在 import.字卡：迁到「主字卡」 */
    if (Array.isArray(cache.text['import.字卡']) && cache.text['import.字卡'].length) {
      cache.text['import.主字卡'] = (cache.text['import.主字卡'] || []).concat(cache.text['import.字卡']);
      delete cache.text['import.字卡'];
      dirty = true;
    }
    cacheId = id;
    if (dirty) M.save(id);
    return cache;
  };

  M.save = function (id) {
    if (!cache) return false;
    return S.saveMaterials(id, cache);
  };

  M.invalidate = function () { cache = null; cacheId = ''; };

  /* ---------- 读取内置 + 导入 ---------- */
  function getDef(path) {
    const seg = path.split('.');
    let cur = DEF;
    for (let i = 0; i < seg.length; i++) {
      if (!cur || typeof cur !== 'object') return null;
      cur = cur[seg[i]];
    }
    return cur;
  }

  M.builtin = function (path) {
    const v = getDef(path);
    if (!Array.isArray(v)) return null;
    return v.filter((x) => {
      const t = typeof x === 'string' ? x : (x && (x.text || x.title || x.name));
      return !isLegacyDrop(t);
    });
  };

  M.imported = function (id, path) {
    const d = M.load(id);
    return Array.isArray(d.text[path]) ? d.text[path] : [];
  };

  /* ---------- 系统预设开关 ----------
     只关闭系统预设；自行添加的字卡不受影响。
     单张字卡用「分类路径::内容」作为稳定 key，分组直接用分类路径。 */
  M.cardKey = function (path, it) {
    const t = typeof it === 'string' ? it : (it && (it.text || it.title || it.name || ''));
    return String(path || '') + '::' + String(t == null ? '' : t).trim();
  };
  M.isGroupDisabled = function (id, path) {
    return !!(M.load(id).disabled.groups[path]);
  };
  M.isCardDisabled = function (id, path, it) {
    return !!(M.load(id).disabled.cards[M.cardKey(path, it)]);
  };
  M.setGroupDisabled = function (id, path, on) {
    const d = M.load(id);
    if (on) d.disabled.groups[path] = 1;
    else delete d.disabled.groups[path];
    M.save(id);
  };
  M.setCardDisabled = function (id, path, it, on) {
    const d = M.load(id);
    const key = M.cardKey(path, it);
    if (on) d.disabled.cards[key] = 1;
    else delete d.disabled.cards[key];
    M.save(id);
  };

  M.pool = function (id, path) {
    const d = M.load(id);
    const groupOff = !!d.disabled.groups[path];
    const base = groupOff ? null : M.builtin(path);
    const out = [];
    if (base) {
      base.forEach((x, i) => {
        if (d.disabled.cards[M.cardKey(path, x)]) return;
        if (x && typeof x === 'object') {
          out.push(Object.assign({ id: path + '#b' + i, title: '', text: '', rare: 0 }, x, {
            text: x.text || x.title || x.name || ''
          }));
        } else {
          out.push({ id: path + '#b' + i, text: String(x), title: '', rare: 0 });
        }
      });
    }
    M.imported(id, path).forEach((x, i) => {
      out.push(Object.assign({ id: x.id || path + '#i' + i, title: '', text: '', rare: 0 }, x, {
        text: x.text || x.title || x.name || ''
      }));
    });
    return out.filter((x) => {
      if (!x || !(x.text || x.title || x.name)) return false;
      if (isLegacyDrop(x.text || x.title || x.name)) return false;
      return true;
    });
  };

  M.images = function (id) {
    const d = M.load(id);
    return d.images.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
  };

  M.imageCount = function (id) {
    return M.load(id).images.length;
  };

  M.counts = function (id) {
    const d = M.load(id);
    let text = 0;
    Object.keys(d.text).forEach((k) => { text += (d.text[k] || []).length; });
    return { text, images: d.images.length, imports: d.imports.length };
  };

  /* ============================================================
     TXT 解析
     · 一行一条
     · 【分类】切换分类
     · 标题：… / 内容：… 成对块
     · 音乐：歌名|歌手|备注；商品：名称|价格|描述；相册：名称|备注
     ============================================================ */
  M.parseTxt = function (raw) {
    const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
    const sections = [];
    let cur = { name: '', items: [] };
    sections.push(cur);
    let buf = [];
    const flush = () => {
      if (!buf.length) return;
      const text = buf.join('\n').trim();
      buf = [];
      if (!text) return;
      if (/^标题[:：]/.test(text) && /^内容[:：]/m.test(text)) {
        const tm = text.match(/^标题[:：]\s*(.*)$/m);
        const cm = text.match(/^内容[:：]\s*([\s\S]*)$/m);
        if (tm && cm) {
          cur.items.push({ title: tm[1].trim(), text: cm[1].trim() });
          return;
        }
      }
      text.split('\n').forEach((ln) => {
        const s = ln.trim();
        if (s) cur.items.push({ text: s });
      });
    };
    lines.forEach((ln) => {
      const s = ln.trim();
      if (!s) { flush(); return; }
      const sm = s.match(/^【(.+?)】$/);
      if (sm) {
        flush();
        cur = { name: sm[1].trim(), items: [] };
        sections.push(cur);
        return;
      }
      if (/^标题[:：]/.test(s) || /^内容[:：]/.test(s)) {
        if (buf.length && !/^标题[:：]/.test(buf[0])) flush();
        buf.push(s);
        return;
      }
      buf.push(s);
    });
    flush();
    return sections.filter((x) => x.items.length);
  };

  M.parseLine = function (kind, item) {
    if (!item) return null;
    if (item.title || item.text) {
      const t = item.text || '';
      if (kind === 'status') return { text: String(item.text || item.title || '').trim().slice(0, 12), tone: item.tone || 'online', weight: typeof item.weight === 'number' ? item.weight : 5 };
      if (kind === 'mood') return { text: String(item.text || item.title || '').trim().slice(0, 8), emoji: item.emoji || '💬', group: item.group || '自定义' };
      if (kind === 'titleText') return { title: item.title || (t.length > 14 ? t.slice(0, 14) : t), text: item.title ? t : (item.text || t) };
    }
    const raw = String(item.text || '').trim();
    if (!raw) return null;
    const parts = raw.split('|').map((s) => s.trim());
    if (kind === 'status') return { text: raw.slice(0, 12), tone: 'online', weight: 5 };
    if (kind === 'mood') return { text: raw.replace(/^\S+\s*/, '').slice(0, 8) || raw.slice(0, 8), emoji: (raw.match(/^\S+/) || ['💬'])[0], group: '自定义' };
    if (kind === 'music') return { title: parts[0], artist: parts[1] || '未知歌手', note: parts[2] || '存着慢慢听。', cat: '收藏' };
    if (kind === 'shop') return { name: parts[0], price: Number(String(parts[1] || '').replace(/[^\d.]/g, '')) || 0, desc: parts[2] || '', cat: '日用品' };
    if (kind === 'photo') return { name: parts[0], note: parts[1] || '' };
    if (kind === 'call') return { name: parts[0], rel: parts[1] || '', type: 'in', dur: parts[2] || '' };
    if (kind === 'file') return { name: parts[0], type: (parts[1] || 'txt').toLowerCase(), cat: '文档', size: parts[2] || '—', text: parts[3] || '' };
    if (kind === 'timeText') {
      const m = raw.match(/^(\d{1,2}[:：]\d{2})\s*(.*)$/);
      return m ? { time: m[1].replace('：', ':'), text: m[2].trim() } : { time: '20:00', text: raw };
    }
    if (kind === 'titleText') return { title: raw.length > 14 ? raw.slice(0, 14) : raw, text: raw };
    return { text: raw };
  };

  const LONG_LIMIT = 180;

  M.importTxt = function (id, raw, fixedPath) {
    const sections = M.parseTxt(raw);
    const d = M.load(id);
    const added = [];
    const skipped = { dup: 0, long: 0, empty: 0 };
    let fileCount = 0;
    const seen = new Set();
    Object.keys(d.text).forEach((k) => (d.text[k] || []).forEach((x) => seen.add(k + '::' + (x.text || '').trim())));

    sections.forEach((sec) => {
      let path = fixedPath;
      if (!path) {
        const p = M.PATHS.find((x) => x.path.endsWith('.' + sec.name) || x.label.endsWith(sec.name));
        if (!p) { skipped.empty += sec.items.length; return; }
        path = p.path;
      }
      const meta = M.PATHS.find((x) => x.path === path) || { kind: 'text' };
      sec.items.forEach((item) => {
        const text = String(item.text || item.title || '').trim();
        if (!text) { skipped.empty++; return; }
        if (text.length > LONG_LIMIT) { skipped.long++; return; }
        const key = path + '::' + text;
        if (seen.has(key)) { skipped.dup++; return; }
        seen.add(key);
        const parsed = M.parseLine(meta.kind, item);
        if (!parsed) { skipped.empty++; return; }
        const entry = Object.assign({ id: U.uid('m'), at: Date.now() }, parsed);
        if (!d.text[path]) d.text[path] = [];
        d.text[path].push(entry);
        added.push(entry);
      });
      fileCount++;
    });

    if (added.length) {
      d.imports.push({ name: M.pathLabel(fixedPath) + (fixedPath ? '' : ' · 按【分类】导入'), count: added.length, at: Date.now() });
      d.imports = d.imports.slice(-40);
      M.save(id);
      M.invalidate();
    }
    return { added: added.length, skipped, files: fileCount };
  };

  /* ============================================================
     字卡 JSON 导入（兼容 mochi / 言字卡 / 序字卡）

     三家导出的字段名不完全一样，这里做归一化：
     · 字符串数组 → 每一行是一张字卡
     · 对象数组 → 从 text/content/quote/name/title 等字段取内容
     · 分类从 category/group/tag/type/app/deck 或所在父级 key 推断
     · 识别聊天状态 / 心情 / 聊天回复 / 查手机各应用
     导入结果一律写进「自行添加字卡」。
     ============================================================ */
  const REPLY_CATS = ['晚安', '早安', '吃饭', '累了', '想你', '天气', '照片', '工作', '闲聊', '感谢', '笑', '难过', '疑问', '清晨问候', '中午问候', '下午问候', '晚上问候', '深夜问候', '通用', '导入'];

  /* 应用别名 → 素材路径前缀 */
  const APP_ALIAS = {
    chat: 'reply', reply: 'reply', 聊天: 'reply', 聊天回复: 'reply', 回复: 'reply',
    status: 'status', 状态: 'status', 聊天状态: 'status',
    mood: 'status', 心情: 'status', 心情状态: 'status', emotion: 'status',
    unsent: 'unsent', 未发送: 'unsent', 未发送消息: 'unsent',
    special: 'special', 特别记录: 'special',
    search: 'search', 浏览器: 'search', 搜索: 'search', browser: 'search',
    notes: 'notes', 备忘录: 'notes', note: 'notes', memo: 'notes',
    sched: 'sched', 日历: 'sched', 日程: 'sched', schedule: 'sched', calendar: 'sched',
    music: 'music', 音乐: 'music',
    shop: 'shop', 购物: 'shop', shopping: 'shop',
    fav: 'fav', 收藏夹: 'fav', favorites: 'fav', favorite: 'fav',
    moments: 'moments', 动态: 'moments', 最近动态: 'moments', moment: 'moments',
    calls: 'calls', 电话: 'calls', call: 'calls',
    files: 'files', 文件: 'files', file: 'files',
    photos: 'photos', 相册: 'photos', photo: 'photos', album: 'photos'
  };

  const PHONE_FALLBACK = {
    unsent: 'unsent.想对你说',
    special: 'special.记录',
    search: 'search.日常',
    notes: 'notes.日常记录',
    sched: 'sched.日常',
    music: 'music.歌曲',
    shop: 'shop.商品',
    fav: 'fav.收藏',
    moments: 'moments.日常',
    calls: 'calls.通话',
    files: 'files.文件',
    photos: 'photos.日常'
  };

  function appBase(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return '';
    if (APP_ALIAS[s]) return APP_ALIAS[s];
    const keys = Object.keys(APP_ALIAS);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (s.indexOf(k.toLowerCase()) >= 0) return APP_ALIAS[k];
    }
    return '';
  }

  function catFor(base, cat) {
    const name = String(cat == null ? '' : cat).trim();
    if (base === 'status') {
      return name.indexOf('心情') >= 0 || /mood|emotion/i.test(name) ? 'status.心情' : 'status.聊天状态';
    }
    if (base === 'reply') {
      const c = REPLY_CATS.find((x) => name.indexOf(x) >= 0);
      return 'reply.' + (c || '导入');
    }
    if (base && PHONE_FALLBACK[base]) {
      const prefix = base + '.';
      const exact = M.PATHS.find((p) => p.path.indexOf(prefix) === 0 && (p.path.slice(prefix.length) === name || name.indexOf(p.path.slice(prefix.length)) >= 0));
      return exact ? exact.path : PHONE_FALLBACK[base];
    }
    /* 没有应用提示：先看唯一分类，再退回聊天导入 */
    const unique = {
      '歌曲': 'music.歌曲', '商品': 'shop.商品', '通话记录': 'calls.通话', '通话': 'calls.通话',
      '文件': 'files.文件', '未发送': 'unsent.想对你说', '特别记录': 'special.记录'
    };
    const u = Object.keys(unique).find((k) => name === k || name.indexOf(k) >= 0);
    if (u) return unique[u];
    const rc = REPLY_CATS.find((x) => name === x || name.indexOf(x) >= 0);
    if (rc) return 'reply.' + rc;
    /* mochi / 言字卡 / 序字卡的聊天字卡：统一进「查手机 · 导入字卡」 */
    if (name) return 'import.主字卡';
    return 'reply.导入';
  }

  function firstStr(obj, keys) {
    for (let i = 0; i < keys.length; i++) {
      const v = obj[keys[i]];
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'number') return String(v);
    }
    return '';
  }

  function objCard(raw, base, cat) {
    const text = firstStr(raw, ['text', 'content', 'quote', 'sentence', 'word', 'body', 'value', 'name', 'title', 'desc', 'description']);
    if (!text) return null;
    const path = catFor(base, cat);
    const meta = M.PATHS.find((p) => p.path === path) || { kind: 'text' };
    if (meta.kind === 'status') {
      return { path, item: { text: text.slice(0, 12), tone: firstStr(raw, ['tone', 'state']) || 'online', weight: Number(raw.weight) || 5 } };
    }
    if (meta.kind === 'mood') {
      return { path, item: { text: text.slice(0, 8), emoji: firstStr(raw, ['emoji', 'icon']) || '💬', group: firstStr(raw, ['group', 'moodGroup']) || '自定义' } };
    }
    if (meta.kind === 'music') {
      return { path, item: { title: text, artist: firstStr(raw, ['artist', 'singer', 'author']) || '未知歌手', note: firstStr(raw, ['note', 'desc']) || '', cat: firstStr(raw, ['musicCat']) || '收藏' } };
    }
    if (meta.kind === 'shop') {
      return { path, item: { name: text, price: Number(raw.price) || 0, desc: firstStr(raw, ['desc', 'note']) || '', cat: firstStr(raw, ['goodsCat']) || '日用品' } };
    }
    if (meta.kind === 'call') {
      return { path, item: { name: text, rel: firstStr(raw, ['rel', 'relation']) || '', type: firstStr(raw, ['callType']) || 'in', dur: firstStr(raw, ['dur', 'duration']) || '' } };
    }
    if (meta.kind === 'file') {
      return { path, item: { name: text, type: (firstStr(raw, ['fileType']) || 'txt').toLowerCase(), size: firstStr(raw, ['size']) || '—', cat: firstStr(raw, ['fileCat']) || '文档' } };
    }
    if (meta.kind === 'photo') return { path, item: { name: text, note: firstStr(raw, ['note', 'desc']) || '' } };
    if (meta.kind === 'timeText') {
      const m = text.match(/^(\d{1,2}[:：]\d{2})\s*(.*)$/);
      return { path, item: { time: m ? m[1].replace('：', ':') : '20:00', text: m ? m[2].trim() : text } };
    }
    if (meta.kind === 'titleText') {
      const title = firstStr(raw, ['title', 'name']);
      return { path, item: title && title !== text ? { title, text } : { text } };
    }
    const group = firstStr(raw, ['group', 'category', 'deck', 'tag']);
    return { path, item: group ? { text, group } : { text } };
  }

  function walkCards(node, ctx, out) {
    if (node == null) return;
    if (typeof node === 'string') {
      const s = node.trim();
      if (s && s.length <= LONG_LIMIT) {
        const base = appBase(ctx.baseHint || ctx.key);
        const path = catFor(base, ctx.catHint || (base === 'status' ? ctx.key : ''));
        const meta = M.PATHS.find((p) => p.path === path) || { kind: 'text' };
        if (meta.kind === 'status') out.push({ path, item: { text: s.slice(0, 12), tone: 'online', weight: 5 } });
        else if (meta.kind === 'mood') out.push({ path, item: { text: s.replace(/^\S+\s*/, '').slice(0, 8) || s.slice(0, 8), emoji: (s.match(/^\S+/) || ['💬'])[0], group: '自定义' } });
        else out.push({ path, item: { text: s } });
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((x) => walkCards(x, ctx, out));
      return;
    }
    if (typeof node !== 'object') return;

    const base = appBase(node.app || node.type || node.module || node.deck || node.source || ctx.baseHint);
    const cat = node.category || node.cat || node.group || node.tag || node.topic || node.deckName || node.title || ctx.catHint;
    const looksCard = firstStr(node, ['text', 'content', 'quote', 'sentence', 'word', 'body', 'value']) ||
      (typeof node.name === 'string' && !Array.isArray(node.cards) && !Array.isArray(node.list) && !Array.isArray(node.items)) ||
      (typeof node.title === 'string' && !Array.isArray(node.cards) && !Array.isArray(node.list) && !Array.isArray(node.items));
    if (looksCard) {
      const got = objCard(node, base, cat);
      if (got) out.push(got);
      return;
    }

    Object.keys(node).forEach((key) => {
      const val = node[key];
      const kb = appBase(key);
      const keyIsStatus = /status|状态|聊天状态/i.test(key);
      const keyIsMood = /mood|心情|emotion/i.test(key);
      const next = {
        baseHint: kb || ctx.baseHint,
        catHint: keyIsStatus || keyIsMood ? key : (Array.isArray(val) ? key : ctx.catHint),
        key
      };
      if (keyIsMood) next.catHint = '心情';
      if (keyIsStatus) next.catHint = '聊天状态';
      walkCards(val, next, out);
    });
  }

  /* ---- 三家字卡格式的专用提取 ---- */
  function plainCardText(x) {
    if (typeof x === 'string') return x.trim();
    if (x && typeof x === 'object') {
      if (typeof x.text === 'string') return x.text.trim();
      if (typeof x.content === 'string') return x.content.trim();
    }
    return '';
  }

  /* 外部字卡的七个分类：主字卡 / 颜文字 / emoji / 表情包 / 拍一拍 / 图片 / 语音 */
  const IMPORT_PATHS = {
    main: 'import.主字卡',
    kaomoji: 'import.颜文字',
    emoji: 'import.emoji',
    sticker: 'import.表情包',
    poke: 'import.拍一拍',
    image: 'import.图片',
    voice: 'import.语音'
  };

  function importPathFor(raw) {
    const s = String(raw == null ? '' : raw);
    if (/颜文字|kaomoji/i.test(s)) return IMPORT_PATHS.kaomoji;
    if (/表情包|sticker/i.test(s)) return IMPORT_PATHS.sticker;
    if (/图片|image|photo/i.test(s)) return IMPORT_PATHS.image;
    if (/语音|voice|audio/i.test(s)) return IMPORT_PATHS.voice;
    if (/^emoji$|表情符号/i.test(s)) return IMPORT_PATHS.emoji;
    if (/拍一拍|poke/i.test(s)) return IMPORT_PATHS.poke;
    return IMPORT_PATHS.main;
  }

  function pushImported(out, text, group, path) {
    const t = String(text == null ? '' : text).trim();
    if (!t || t.length > LONG_LIMIT) return;
    if (/^(data:|https?:|idb:)/i.test(t)) return;
    out.push({
      path: path || IMPORT_PATHS.main,
      item: { text: t, group: String(group == null ? '' : group).trim() }
    });
  }

  /* 表情包 / 图片 / 语音：只保留名称和类型，不把 dataURL 写进 localStorage */
  function mediaCardName(x, fallback) {
    if (typeof x === 'string') {
      if (/^(data:|https?:|idb:)/i.test(x)) return fallback;
      const p = x.split('|||')[0].trim();
      return p || fallback;
    }
    if (x && typeof x === 'object') {
      return String(x.name || x.title || x.text || x.note || '').trim() || fallback;
    }
    return fallback;
  }

  function pushMedia(out, x, group, path, fallback) {
    const name = mediaCardName(x, fallback);
    if (!name) return;
    out.push({
      path,
      item: { text: name.slice(0, 60), group: String(group == null ? '' : group).trim(), media: path.split('.')[1] }
    });
  }

  function pushStatus(out, text, kind) {
    const t = String(text == null ? '' : text).trim();
    if (!t) return;
    if (kind === 'mood') {
      const m = t.match(/^(\p{Extended_Pictographic}(?:\uFE0F)?)\s*(.*)$/u);
      out.push({ path: 'status.心情', item: { text: (m ? m[2] : t).slice(0, 8) || t.slice(0, 8), emoji: m ? m[1] : '💬', group: '导入' } });
    } else {
      out.push({ path: 'status.聊天状态', item: { text: t.slice(0, 12), tone: 'online', weight: 5 } });
    }
  }

  function statusKindOf(groupName) {
    return /心情|情绪|mood|emotion|此刻/i.test(String(groupName || '')) ? 'mood' : 'chat';
  }

  /* mochi 裸库：{ text:[["组名",["卡"]]], kaomoji:[...], ... } */
  function extractMochiLib(out, lib, prefix) {
    if (!lib || typeof lib !== 'object') return;
    const map = {
      text: { path: IMPORT_PATHS.main, label: '文字' },
      sync: { path: IMPORT_PATHS.main, label: '同步' },
      reach: { path: IMPORT_PATHS.main, label: '互动' },
      kaomoji: { path: IMPORT_PATHS.kaomoji, label: '颜文字' },
      emoji: { path: IMPORT_PATHS.emoji, label: 'emoji' },
      poke: { path: IMPORT_PATHS.poke, label: '拍一拍' },
      sticker: { path: IMPORT_PATHS.sticker, label: '表情包', media: true },
      image: { path: IMPORT_PATHS.image, label: '图片', media: true },
      voice: { path: IMPORT_PATHS.voice, label: '语音', media: true }
    };
    Object.keys(map).forEach((cat) => {
      const rows = lib[cat];
      if (!Array.isArray(rows)) return;
      const meta = map[cat];
      rows.forEach((row) => {
        if (!Array.isArray(row)) return;
        const group = String(row[0] == null ? '' : row[0]).trim();
        const label = (prefix ? prefix + ' · ' : '') + (group || meta.label);
        const cards = Array.isArray(row[1]) ? row[1] : [];
        cards.forEach((c, i) => {
          if (meta.media) {
            pushMedia(out, c, label, meta.path, meta.label + ' ' + (i + 1));
            return;
          }
          const text = plainCardText(c);
          if (text) pushImported(out, text, label, meta.path);
        });
      });
    });
  }

  function isMochiNaked(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    const keys = Object.keys(obj);
    return keys.length > 0 && keys.every((k) => obj[k] == null || Array.isArray(obj[k])) &&
      keys.some((k) => ['text', 'kaomoji', 'emoji', 'sticker', 'voice', 'poke'].indexOf(k) >= 0);
  }

  function extractGroups(out, groups, source) {
    if (!Array.isArray(groups)) return;
    groups.forEach((g) => {
      if (!g || typeof g !== 'object') return;
      const name = String(g.name || g.title || g.group || '').trim();
      const category = String(g.category || g.cat || g.type || '').trim();
      const scope = String(g.scope || '').trim();
      const cards = Array.isArray(g.cards) ? g.cards : (Array.isArray(g.items) ? g.items : (Array.isArray(g.list) ? g.list : []));
      const isStatus = category === 'TA心里话' || name === '状态签名' || (source === 'xuzika' && /状态|心情|情绪/.test(name));
      const scopePrefix = scope === 'own' ? '专属' : scope === 'public' ? '公用' : scope === 'mass' ? '大众' : '';
      const label = (scopePrefix ? scopePrefix + ' · ' : '') + (name || category || '未分组');
      const path = importPathFor(category || name);
      const media = path === IMPORT_PATHS.sticker || path === IMPORT_PATHS.image || path === IMPORT_PATHS.voice;
      cards.forEach((c, i) => {
        if (isStatus || (source === 'xuzika' && /状态/.test(category))) {
          pushStatus(out, plainCardText(c), /心情|情绪/.test(name) ? 'mood' : 'chat');
          return;
        }
        if (source === 'yan' && /心情|情绪/.test(name)) {
          pushStatus(out, plainCardText(c), 'mood');
          return;
        }
        if (media) {
          pushMedia(out, c, label, path, path.split('.')[1] + ' ' + (i + 1));
          return;
        }
        const text = plainCardText(c);
        if (text) pushImported(out, text, label, path);
      });
    });
  }

  function extractMochiFullBackup(out, data) {
    const store = data.idb && typeof data.idb === 'object' ? data.idb : null;
    if (store) {
      Object.keys(store).forEach((key) => {
        if (!/cc-groups/i.test(key) || /-off$/i.test(key)) return;
        let val = store[key];
        if (typeof val === 'string') {
          try { val = JSON.parse(val); } catch (e) { return; }
        }
        extractMochiLib(out, val, /cc-groups-public/i.test(key) ? '公用' : '专属');
      });
    }
    const ls = data.ls && typeof data.ls === 'object' ? data.ls : null;
    if (ls) {
      Object.keys(ls).forEach((key) => {
        let val = ls[key];
        if (/cc-groups/i.test(key) && !/-off$/i.test(key)) {
          if (typeof val === 'string') { try { val = JSON.parse(val); } catch (e) { return; } }
          extractMochiLib(out, val, /cc-groups-public/i.test(key) ? '公用' : '专属');
          return;
        }
        if (!/tongpin-status/i.test(key)) return;
        if (typeof val === 'string') {
          try { val = JSON.parse(val); } catch (e) { return; }
        }
        if (Array.isArray(val)) val.forEach((t) => pushStatus(out, t, 'chat'));
      });
    }
  }

  function extractXuzika(out, data) {
    if (Array.isArray(data.groups)) extractGroups(out, data.groups, 'xuzika');
    const misc = data.misc;
    if (misc && Array.isArray(misc.status)) {
      misc.status.forEach((g) => {
        if (!g || typeof g !== 'object') return;
        const cards = Array.isArray(g.cards) ? g.cards : [];
        const kind = statusKindOf(g.name);
        cards.forEach((c) => pushStatus(out, plainCardText(c), kind));
      });
    }
  }

  function extractYan(out, data) {
    if (Array.isArray(data.groups)) extractGroups(out, data.groups, 'yan');
    const own = data.emotionOwn || data.emotion;
    if (own && typeof own === 'object') {
      ['mood', 'heart', 'intent'].forEach((k) => {
        const rows = own[k];
        if (!Array.isArray(rows)) return;
        rows.forEach((g) => {
          const cards = g && Array.isArray(g.c) ? g.c : [];
          cards.forEach((c) => pushStatus(out, plainCardText(c && (c.t || c.text || c)), 'mood'));
        });
      });
    }
  }

  function extractMilk(out, data) {
    (Array.isArray(data.customReplies) ? data.customReplies : []).forEach((t) => pushImported(out, plainCardText(t), '文字', IMPORT_PATHS.main));
    (Array.isArray(data.customReplyGroups) ? data.customReplyGroups : []).forEach((g) => {
      const name = g && (g.name || g.title) || '文字';
      const items = g && Array.isArray(g.items) ? g.items : [];
      items.forEach((t) => pushImported(out, plainCardText(t), name, IMPORT_PATHS.main));
    });
    (Array.isArray(data.customEmojis) ? data.customEmojis : []).forEach((t) => pushImported(out, plainCardText(t), 'emoji', IMPORT_PATHS.emoji));
    (Array.isArray(data.customPokes) ? data.customPokes : []).forEach((t) => pushImported(out, plainCardText(t), '拍一拍', IMPORT_PATHS.poke));
    (Array.isArray(data.stickerLibrary) ? data.stickerLibrary : []).forEach((t, i) => {
      pushMedia(out, t, '表情包', IMPORT_PATHS.sticker, '表情包 ' + (i + 1));
    });
    (Array.isArray(data.customStickers) ? data.customStickers : []).forEach((t, i) => {
      pushMedia(out, t, '表情包', IMPORT_PATHS.sticker, '表情包 ' + (i + 1));
    });
  }

  function extractKnownFormat(data) {
    const out = [];
    if (!data || typeof data !== 'object') return out;
    if (data.app === 'mochi-ccfull' && data.data && typeof data.data === 'object') {
      Object.keys(data.data).forEach((key) => {
        if (/^cc(Pub|Own)(Fun)?$/.test(key) || /^cc(Pub|Own)$/.test(key)) {
          extractMochiLib(out, data.data[key], /Own/.test(key) ? '专属' : '公用');
        }
      });
      return out;
    }
    if (data.app === 'xuzika-cards' || data.app === 'xuzika' || (data.ver != null && Array.isArray(data.groups))) {
      extractXuzika(out, data);
      return out;
    }
    if (data.app === 'mochi-zika' || data.idb || data.ls) {
      extractMochiFullBackup(out, data);
      return out;
    }
    if (Array.isArray(data.groups) && (data.profile || data.contacts || data.behavior || data.stickers)) {
      extractYan(out, data);
      return out;
    }
    if (Array.isArray(data.groups)) {
      extractGroups(out, data.groups, 'yan');
      return out;
    }
    if (isMochiNaked(data)) {
      extractMochiLib(out, data, '');
      return out;
    }
    if (data.exportDate || Array.isArray(data.customReplyGroups) || Array.isArray(data.customReplies)) {
      extractMilk(out, data);
      return out;
    }
    if (data.data && typeof data.data === 'object' && (data.data.groups || data.data.groups === undefined)) {
      return extractKnownFormat(data.data);
    }
    return out;
  }

  /* 解析 JSON，不写入；返回可预览的条目与分类统计 */
  M.parseCardsJson = function (raw) {
    let data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (e) { return null; }
    }
    if (data == null) return null;
    const out = extractKnownFormat(data);
    if (!out.length) {
      const ctx = { baseHint: '', catHint: '', key: '' };
      walkCards(data, ctx, out);
    }

    const seen = new Set();
    const items = out.filter((x) => {
      if (!x || !x.path || !x.item) return false;
      const t = x.item.text || x.item.title || x.item.name || '';
      if (!t || isLegacyDrop(t) || /^(data:|https?:)/i.test(t) || t.length > LONG_LIMIT) return false;
      const key = x.path + '::' + t;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const counts = {};
    items.forEach((x) => { counts[x.path] = (counts[x.path] || 0) + 1; });
    const root = (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
    const name = String(root.app || root.source || root.appName || root.name || root.format || '').trim();
    return { items, counts, name: name || '外部字卡' };
  };

  M.importCardsJson = function (id, raw, label) {
    const parsed = M.parseCardsJson(raw);
    if (!parsed) return null;
    const d = M.load(id);
    const seen = new Set();
    Object.keys(d.text).forEach((k) => (d.text[k] || []).forEach((x) => {
      seen.add(k + '::' + String(x && (x.text || x.title || x.name) || '').trim());
    }));
    let added = 0;
    let skipped = 0;
    parsed.items.forEach((x) => {
      const t = String(x.item.text || x.item.title || x.item.name || '').trim();
      if (!t) { skipped++; return; }
      if (isLegacyDrop(t)) { skipped++; return; }
      const key = x.path + '::' + t;
      if (seen.has(key)) { skipped++; return; }
      seen.add(key);
      if (!d.text[x.path]) d.text[x.path] = [];
      d.text[x.path].push(Object.assign({ id: U.uid('m'), at: Date.now() }, x.item));
      added++;
    });
    if (added) {
      d.imports.push({ name: (label || parsed.name) + ' · JSON 字卡', count: added, at: Date.now() });
      d.imports = d.imports.slice(-40);
      M.save(id);
      M.invalidate();
    }
    return { added, skipped, counts: parsed.counts, name: parsed.name };
  };

  M.importTxtFiles = async function (id, files, fixedPath) {
    const all = { added: 0, skipped: { dup: 0, long: 0, empty: 0 }, files: 0 };
    for (const f of files) {
      try {
        const text = await U.readTextFile(f);
        const r = M.importTxt(id, text, fixedPath);
        all.added += r.added;
        all.skipped.dup += r.skipped.dup;
        all.skipped.long += r.skipped.long;
        all.skipped.empty += r.skipped.empty;
        all.files += 1;
      } catch (e) {}
    }
    return all;
  };

  /* ============================================================
     图片库
     ============================================================ */
  M.addImage = async function (id, file, album, note) {
    const data = await U.compressImage(file, 1500, 0.8);
    const name = U.uid('img');
    const ref = await Y.store.media.put(name, data);
    const meta = {
      id: U.uid('mi'),
      name: note || (file.name || '').replace(/\.[^.]+$/, '') || '一张照片',
      note: note || '',
      album: album || '日常',
      ref,
      at: Date.now()
    };
    const d = M.load(id);
    d.images.push(meta);
    M.save(id);
    M.invalidate();
    return meta;
  };

  /* 链接导入：不下载、不压缩，直接记住图片地址；重复链接只留一张 */
  function imageUrlName(url) {
    if (/^data:image\//i.test(url)) return '粘贴的图片';
    try {
      const u = new URL(url, (typeof location !== 'undefined' && location.href) || 'http://localhost/');
      const seg = decodeURIComponent((u.pathname.split('/').filter(Boolean).pop() || '').replace(/\.[a-z0-9]{1,6}$/i, ''));
      return (seg || u.hostname || '网络图片').slice(0, 40);
    } catch (e) { return '网络图片'; }
  }

  M.addImageUrl = function (id, url, album, note) {
    const src = String(url || '').trim();
    if (!/^(https?:\/\/|data:image\/)/i.test(src)) return null;
    const d = M.load(id);
    if (d.images.some((x) => x && (x.src === src || x.ref === src))) return null;
    const meta = {
      id: U.uid('mi'),
      name: note || imageUrlName(src),
      note: note || '',
      album: album || '日常',
      ref: '',
      src,
      at: Date.now()
    };
    d.images.push(meta);
    M.save(id);
    M.invalidate();
    return meta;
  };

  M.removeImage = function (id, imageId) {
    const d = M.load(id);
    d.images = d.images.filter((x) => x.id !== imageId);
    M.save(id);
    M.invalidate();
  };

  M.addText = function (id, path, item) {
    const d = M.load(id);
    if (!d.text[path]) d.text[path] = [];
    d.text[path].push(Object.assign({ id: U.uid('m'), at: Date.now() }, item));
    M.save(id);
    M.invalidate();
  };

  M.removeText = function (id, path, entryId, text) {
    const d = M.load(id);
    const arr = d.text[path];
    if (!Array.isArray(arr)) return false;
    const i = arr.findIndex((x) => x && ((entryId && x.id === entryId) || (!entryId && text != null && (x.text || x.title) === text)));
    if (i < 0) return false;
    arr.splice(i, 1);
    if (!arr.length) delete d.text[path];
    M.save(id);
    M.invalidate();
    return true;
  };

  M.clearImported = function (id) {
    const d = M.load(id);
    d.text = {};
    d.images = [];
    d.imports = [];
    M.save(id);
    M.invalidate();
  };

  Y.materials = M;
})();
