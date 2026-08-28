// Foto: $0.children[0].children[0].children[0].children[0].children[0]
// Username: $0.children[0].children[0].children[0].children[0].children[1].children[0].children[0].children[0]
// Name: $0.children[0].children[0].children[0].children[0].children[1].children[0].children[0].children[1]


let $searchBar = Array.from(document.querySelectorAll('*')).findLast(el => el.textContent.trim() === 'Buscar');
let $commonParent = $searchBar.parentNode.parentNode.parentNode.parentNode.parentNode;
let $userList = $commonParent.children[2].children[0].children[0]
console.log('Quantity: ', $userList.children.length);


function getList(userList) {
    const users = [];
    for (let i = 0; i < userList.children.length; i++) {
        users.push(mapUserData(userList.children[i]))
    }
    return users;
}

function mapUserData(user) {
    if (!user) {
        return null;
    }

    const photo = user.querySelector('img')?.src ?? null;
    const username = user.children[0].children[0].children[0].children[1].children[0].children[0].children[0].textContent
    const name = user.children[0].children[0].children[0].children[1].children[0].children[0].children[1].textContent
    return { photo, username, name }
}

copy(getList($userList))